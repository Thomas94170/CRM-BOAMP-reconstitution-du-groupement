import { Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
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
  search?: string;
  page?: number;
  limit?: number;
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
      const res = await fetch(url);
      if (!res.ok) {
        const body = await res.text().catch(() => '');
        throw new Error(`DiDo Sitadel HTTP ${res.status}: ${body.slice(0, 200)}`);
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

  async findOne(id: string): Promise<PermisSitadel> {
    const item = await this.prisma.permisSitadel.findUnique({ where: { id } });
    if (!item) {
      throw new NotFoundException(`Permis Sitadel ${id} introuvable.`);
    }
    return item;
  }
}
