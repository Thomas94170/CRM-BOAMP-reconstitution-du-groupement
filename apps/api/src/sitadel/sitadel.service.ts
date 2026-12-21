import {
  BadGatewayException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { PermisSitadel, Prisma } from '@crm/db';
import { PrismaService } from '../prisma/prisma.service';
import { NatureProjetSitadel, normalizeSitadelRow } from './sitadel.normalizer';

const DEFAULT_DIDO_BASE_URL = 'https://data.statistiques.developpement-durable.gouv.fr/dido/api/v1';
const SITADEL_DATASET_ID = '6513f0189d7d312c80ec5b5b';
const DATAFILES: Record<NatureProjetSitadel, string> = {
  NON_RESIDENTIEL: 'f8f0700f-806c-40a7-83b1-f21cf507e7c4',
  LOGEMENT: '8b35affb-55fc-4c1f-915b-7750f974446a',
};
const ALLOWED_DIDO_PAGE_SIZES = [10, 20, 50, 100] as const;

export interface SitadelSyncOptions {
  departement?: string;
  anneeMin?: number;
  limit?: number;
  nature?: NatureProjetSitadel | 'ALL';
}

export interface SitadelQueryOptions {
  departement?: string;
  statut?: string;
  natureProjet?: string;
  surfaceMin?: number;
  onlyWithSiren?: boolean;
  search?: string;
  page?: number;
  limit?: number;
}

export interface SitadelDetailResponse extends PermisSitadel {
  details: {
    surfaces: {
      habitation: number;
      bureaux: number;
      commerce: number;
      industrie: number;
      entrepot: number;
      hebergement: number;
      servicePublic: number;
    };
    travaux: {
      extension: boolean;
      surelevation: boolean;
      niveauxSupp: boolean;
      nbNiveauxMax: number;
      recoursArchitecte: boolean;
      superficieTerrain: number;
    };
    cadastre: string | null;
    jalons: {
      depot: string | null;
      autorisation: string | null;
      ouvertureChantierDoc: string | null;
      achevementDaact: string | null;
    };
  };
  entrepriseInfo: {
    nomComplet: string | null;
    naf: string | null;
    adresseSiege: string | null;
    dirigeants: string[];
  } | null;
}

@Injectable()
export class SitadelService {
  private readonly logger = new Logger(SitadelService.name);

  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  private getDidoBaseUrl(): string {
    return (process.env.SITADEL_DIDO_BASE_URL?.trim() || DEFAULT_DIDO_BASE_URL).replace(/\/+$/, '');
  }

  private pickDiDoPageSize(requested?: number): (typeof ALLOWED_DIDO_PAGE_SIZES)[number] {
    const target = requested ?? 50;
    for (const size of [...ALLOWED_DIDO_PAGE_SIZES].reverse()) {
      if (target >= size) return size;
    }
    return 10;
  }

  private async resolveLatestMillesime(baseUrl: string): Promise<string> {
    try {
      const res = await fetch(`${baseUrl}/datasets/${SITADEL_DATASET_ID}`);
      if (res.ok) {
        const ds = (await res.json()) as {
          datafiles?: Array<{ millesimes?: Array<{ millesime?: string }> }>;
        };
        const latest = ds.datafiles?.[0]?.millesimes?.slice(-1)?.[0]?.millesime;
        if (latest) return latest;
      }
    } catch (err) {
      this.logger.warn(
        `Impossible de résoudre le millésime DiDo, repli par défaut: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
    return '2026-11';
  }

  private async resolveApplicantDenomination(siren: string): Promise<string | null> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);
    try {
      const res = await fetch(
        `https://recherche-entreprises.api.gouv.fr/search?q=${encodeURIComponent(siren)}&per_page=1`,
        { signal: controller.signal },
      );
      if (!res.ok) return null;
      const payload = (await res.json()) as {
        results?: Array<{ nom_complet?: string; siren?: string }>;
      };
      const match = payload.results?.[0];
      return match?.siren === siren ? (match.nom_complet ?? null) : null;
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  async syncFromDiDo(options: SitadelSyncOptions = {}) {
    const baseUrl = this.getDidoBaseUrl();
    const millesime = await this.resolveLatestMillesime(baseUrl);
    const pageSize = this.pickDiDoPageSize(options.limit);
    const anneeMin = options.anneeMin ?? new Date().getFullYear() - 1;
    const natures: NatureProjetSitadel[] =
      options.nature === 'LOGEMENT'
        ? ['LOGEMENT']
        : options.nature === 'NON_RESIDENTIEL'
          ? ['NON_RESIDENTIEL']
          : ['NON_RESIDENTIEL', 'LOGEMENT'];

    let fetched = 0;
    let created = 0;
    let updated = 0;
    let skipped = 0;
    const sirenCache = new Map<string, string | null>();

    for (const nature of natures) {
      const rid = DATAFILES[nature];
      const params = new URLSearchParams({
        millesime,
        page: '1',
        pageSize: String(pageSize),
        AN_DEPOT: `gte:${anneeMin}`,
      });
      if (options.departement?.trim()) {
        params.set('DEP_CODE', `eq:${options.departement.trim()}`);
      }

      const url = `${baseUrl}/datafiles/${rid}/rows?${params.toString()}`;
      let res: Response;
      try {
        res = await fetch(url, { signal: AbortSignal.timeout(15_000) });
      } catch (err) {
        throw new ServiceUnavailableException(
          `API Sitadel DiDo inaccessible ou expirée : ${err instanceof Error ? err.message : String(err)}`,
        );
      }
      if (!res.ok) {
        const body = await res.text().catch(() => '');
        throw new BadGatewayException(`DiDo Sitadel HTTP ${res.status}: ${body.slice(0, 200)}`);
      }

      const json = (await res.json()) as { data?: Array<Record<string, unknown>> };
      const rows = Array.isArray(json.data) ? json.data : [];
      fetched += rows.length;

      for (const rawRow of rows) {
        const normalized = normalizeSitadelRow(rawRow, nature);
        if (!normalized) {
          skipped += 1;
          continue;
        }

        if (normalized.sirenDemandeur && !normalized.denominationDemandeur) {
          if (!sirenCache.has(normalized.sirenDemandeur)) {
            sirenCache.set(
              normalized.sirenDemandeur,
              await this.resolveApplicantDenomination(normalized.sirenDemandeur),
            );
          }
          normalized.denominationDemandeur = sirenCache.get(normalized.sirenDemandeur) ?? null;
        }

        const existing = await this.prisma.permisSitadel.findUnique({
          where: { numDau: normalized.numDau },
          select: { id: true },
        });

        const dataPayload = {
          typeDau: normalized.typeDau,
          etatDau: normalized.etatDau,
          statut: normalized.statut,
          natureProjet: normalized.natureProjet,
          surfaceCreee: normalized.surfaceCreee,
          nbLogements: normalized.nbLogements,
          codeDepartement: normalized.codeDepartement,
          departement: normalized.departement,
          codeCommune: normalized.codeCommune,
          commune: normalized.commune,
          codePostal: normalized.codePostal,
          adresse: normalized.adresse,
          sirenDemandeur: normalized.sirenDemandeur,
          denominationDemandeur: normalized.denominationDemandeur,
          dateDepot: normalized.dateDepot,
          dateAutorisation: normalized.dateAutorisation,
          anneeDepot: normalized.anneeDepot,
          donneesBrutes: normalized.donneesBrutes as Prisma.InputJsonValue,
        };

        if (existing) {
          await this.prisma.permisSitadel.update({
            where: { id: existing.id },
            data: dataPayload,
          });
          updated += 1;
        } else {
          await this.prisma.permisSitadel.create({
            data: {
              numDau: normalized.numDau,
              ...dataPayload,
            },
          });
          created += 1;
        }
      }
    }

    return {
      millesime,
      fetched,
      created,
      updated,
      skipped,
    };
  }

  async findAll(query: SitadelQueryOptions = {}) {
    const page = Math.max(query.page ?? 1, 1);
    const limit = Math.min(Math.max(query.limit ?? 25, 1), 100);
    const where: Prisma.PermisSitadelWhereInput = {};

    if (query.departement?.trim()) {
      where.codeDepartement = query.departement.trim();
    }
    if (query.statut?.trim()) {
      where.statut = query.statut.trim();
    }
    if (query.natureProjet?.trim()) {
      where.natureProjet = query.natureProjet.trim();
    }
    if (typeof query.surfaceMin === 'number' && Number.isFinite(query.surfaceMin) && query.surfaceMin > 0) {
      where.surfaceCreee = { gte: query.surfaceMin };
    }
    if (query.onlyWithSiren) {
      where.sirenDemandeur = { not: null };
    }
    if (query.search?.trim()) {
      const term = query.search.trim();
      where.OR = [
        { numDau: { contains: term, mode: 'insensitive' } },
        { commune: { contains: term, mode: 'insensitive' } },
        { adresse: { contains: term, mode: 'insensitive' } },
        { denominationDemandeur: { contains: term, mode: 'insensitive' } },
      ];
    }

    const [total, data] = await Promise.all([
      this.prisma.permisSitadel.count({ where }),
      this.prisma.permisSitadel.findMany({
        where,
        orderBy: [
          { dateAutorisation: 'desc' },
          { dateDepot: 'desc' },
          { createdAt: 'desc' },
        ],
        skip: (page - 1) * limit,
        take: limit,
        select: {
          id: true,
          numDau: true,
          typeDau: true,
          etatDau: true,
          statut: true,
          natureProjet: true,
          surfaceCreee: true,
          nbLogements: true,
          codeDepartement: true,
          departement: true,
          codeCommune: true,
          commune: true,
          codePostal: true,
          adresse: true,
          sirenDemandeur: true,
          denominationDemandeur: true,
          dateDepot: true,
          dateAutorisation: true,
          anneeDepot: true,
          createdAt: true,
        },
      }),
    ]);

    return { data, total, page, limit };
  }

  private async fetchEntrepriseDetails(siren: string): Promise<SitadelDetailResponse['entrepriseInfo']> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);
    try {
      const res = await fetch(
        `https://recherche-entreprises.api.gouv.fr/search?q=${encodeURIComponent(siren)}&per_page=1`,
        { signal: controller.signal },
      );
      if (!res.ok) return null;
      const payload = (await res.json()) as {
        results?: Array<{
          siren?: string;
          nom_complet?: string;
          activite_principale?: string;
          siege?: { adresse?: string };
          dirigeants?: Array<{ nom?: string; prenoms?: string; qualite?: string }>;
        }>;
      };
      const match = payload.results?.[0];
      if (!match || match.siren !== siren) return null;
      const dirigeants = (match.dirigeants ?? [])
        .slice(0, 5)
        .map((d) => [d.prenoms, d.nom, d.qualite ? `(${d.qualite})` : ''].filter(Boolean).join(' '))
        .filter(Boolean);
      return {
        nomComplet: match.nom_complet ?? null,
        naf: match.activite_principale ?? null,
        adresseSiege: match.siege?.adresse ?? null,
        dirigeants,
      };
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  async findOne(id: string): Promise<SitadelDetailResponse> {
    const item = await this.prisma.permisSitadel.findUnique({ where: { id } });
    if (!item) {
      throw new NotFoundException(`Permis Sitadel ${id} introuvable.`);
    }

    const raw = (item.donneesBrutes ?? {}) as Record<string, unknown>;
    const num = (key: string) => {
      const val = Number(raw[key]);
      return Number.isFinite(val) ? val : 0;
    };
    const str = (key: string) => (typeof raw[key] === 'string' && raw[key].trim() ? raw[key].trim() : null);

    const sec = str('SEC_CADASTRE1');
    const par = str('NUM_CADASTRE1');
    const cadastre = sec && par ? `${sec} ${par}` : sec || par;

    const entrepriseInfo = item.sirenDemandeur
      ? await this.fetchEntrepriseDetails(item.sirenDemandeur)
      : null;

    return {
      ...item,
      details: {
        surfaces: {
          habitation: num('SURF_HAB_CREEE'),
          bureaux: num('SURF_BUR_CREEE'),
          commerce: num('SURF_COM_CREEE'),
          industrie: num('SURF_IND_CREEE'),
          entrepot: num('SURF_ENT_CREEE'),
          hebergement: num('SURF_HEB_CREEE'),
          servicePublic: num('SURF_PUB_CREEE'),
        },
        travaux: {
          extension: Boolean(raw.I_EXTENSION),
          surelevation: Boolean(raw.I_SURELEVATION),
          niveauxSupp: Boolean(raw.I_NIVSUPP),
          nbNiveauxMax: num('NB_NIV_MAX'),
          recoursArchitecte: Boolean(raw.REC_ARCHI),
          superficieTerrain: num('SUPERFICIE_TERRAIN'),
        },
        cadastre,
        jalons: {
          depot: str('DR_DEPOT'),
          autorisation: str('DATE_REELLE_AUTORISATION'),
          ouvertureChantierDoc: str('DATE_REELLE_DOC'),
          achevementDaact: str('DATE_REELLE_DAACT'),
        },
      },
      entrepriseInfo,
    };
  }
}
