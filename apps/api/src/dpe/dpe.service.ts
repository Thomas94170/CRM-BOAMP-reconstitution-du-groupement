import {
  BadGatewayException,
  Inject,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { BienDpeAdeme, Prisma } from '@crm/db';
import { PrismaService } from '../prisma/prisma.service';
import { CategorieDpe, normalizeAdemeDpeRow } from './dpe.normalizer';

const DEFAULT_ADEME_BASE_URL = 'https://data.ademe.fr/data-fair/api/v1';
const ADEME_DATASETS: Record<CategorieDpe, string> = {
  LOGEMENT: 'meg-83tjwtg8dyz4vv7h1dqe',
  TERTIAIRE: 'j9ol0fwjqckyf49vr29nknbu',
};

export interface DpeSyncOptions {
  departement?: string;
  etiquettes?: string[];
  categorie?: CategorieDpe | 'ALL';
  limit?: number;
}

export interface DpeQueryOptions {
  departement?: string;
  etiquetteDpe?: string;
  categorie?: string;
  typeBatiment?: string;
  energie?: string;
  surfaceMin?: number;
  search?: string;
  page?: number;
  limit?: number;
}

export interface DpeEntrepriseMatch {
  siren: string;
  nomComplet: string;
  naf: string | null;
  adresse: string | null;
  dirigeants: string[];
}

export interface DpeDetailResponse extends BienDpeAdeme {
  details: {
    isolation: {
      enveloppe: string | null;
      murs: string | null;
      menuiseries: string | null;
      plancherBas: string | null;
    };
    deperditions: {
      murs: number | null;
      planchersBas: number | null;
      planchersHauts: number | null;
      baiesVitrees: number | null;
    };
    coutsAnnuels: {
      total5Usages: number | null;
      chauffage: number | null;
    };
    geopoint: string | null;
    periodeConstruction: string | null;
    methodeDpe: string | null;
  };
  entreprisesAdresse: DpeEntrepriseMatch[];
  totalEntreprisesAdresse: number;
}

@Injectable()
export class DpeService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  private getAdemeBaseUrl(): string {
    return (process.env.ADEME_DPE_BASE_URL?.trim() || DEFAULT_ADEME_BASE_URL).replace(/\/+$/, '');
  }

  async syncFromAdeme(options: DpeSyncOptions = {}) {
    const baseUrl = this.getAdemeBaseUrl();
    const size = Math.min(Math.max(options.limit ?? 50, 1), 100);
    const etiquettes =
      options.etiquettes && options.etiquettes.length > 0
        ? options.etiquettes.map((e) => e.trim().toUpperCase()).filter(Boolean)
        : ['E', 'F', 'G'];

    const categories: CategorieDpe[] =
      options.categorie === 'LOGEMENT'
        ? ['LOGEMENT']
        : options.categorie === 'TERTIAIRE'
          ? ['TERTIAIRE']
          : ['TERTIAIRE', 'LOGEMENT'];

    const qsParts = [`etiquette_dpe:(${etiquettes.join(' OR ')})`];
    if (options.departement?.trim()) {
      qsParts.push(`code_departement_ban:"${options.departement.trim()}"`);
    }
    const qs = qsParts.join(' AND ');

    let fetched = 0;
    let created = 0;
    let updated = 0;
    let skipped = 0;

    for (const categorie of categories) {
      const datasetId = ADEME_DATASETS[categorie];
      const params = new URLSearchParams({
        size: String(size),
        qs,
        sort: '-date_etablissement_dpe',
      });

      let res: Response;
      try {
        res = await fetch(`${baseUrl}/datasets/${datasetId}/lines?${params.toString()}`, {
          signal: AbortSignal.timeout(15_000),
        });
      } catch (err) {
        throw new ServiceUnavailableException(
          `API ADEME DPE inaccessible ou expirée : ${err instanceof Error ? err.message : String(err)}`,
        );
      }
      if (!res.ok) {
        const body = await res.text().catch(() => '');
        throw new BadGatewayException(`ADEME DPE HTTP ${res.status}: ${body.slice(0, 200)}`);
      }

      const payload = (await res.json()) as { results?: Array<Record<string, unknown>> };
      const rows = Array.isArray(payload.results) ? payload.results : [];
      fetched += rows.length;

      for (const rawRow of rows) {
        const normalized = normalizeAdemeDpeRow(rawRow, categorie);
        if (!normalized) {
          skipped += 1;
          continue;
        }

        const existing = await this.prisma.bienDpeAdeme.findUnique({
          where: { numeroDpe: normalized.numeroDpe },
          select: { id: true },
        });

        const dataPayload = {
          categorie: normalized.categorie,
          etiquetteDpe: normalized.etiquetteDpe,
          etiquetteGes: normalized.etiquetteGes,
          typeBatiment: normalized.typeBatiment,
          secteurActivite: normalized.secteurActivite,
          surface: normalized.surface,
          anneeConstruction: normalized.anneeConstruction,
          energieChauffage: normalized.energieChauffage,
          consoKwhEpM2An: normalized.consoKwhEpM2An,
          codeDepartement: normalized.codeDepartement,
          codePostal: normalized.codePostal,
          commune: normalized.commune,
          adresse: normalized.adresse,
          dateEtablissement: normalized.dateEtablissement,
          donneesBrutes: normalized.donneesBrutes as Prisma.InputJsonValue,
        };

        if (existing) {
          await this.prisma.bienDpeAdeme.update({
            where: { id: existing.id },
            data: dataPayload,
          });
          updated += 1;
        } else {
          await this.prisma.bienDpeAdeme.create({
            data: {
              numeroDpe: normalized.numeroDpe,
              ...dataPayload,
            },
          });
          created += 1;
        }
      }
    }

    return {
      etiquettes,
      fetched,
      created,
      updated,
      skipped,
    };
  }

  async findAll(query: DpeQueryOptions = {}) {
    const page = Math.max(query.page ?? 1, 1);
    const limit = Math.min(Math.max(query.limit ?? 25, 1), 100);
    const where: Prisma.BienDpeAdemeWhereInput = {};

    if (query.departement?.trim()) {
      where.codeDepartement = query.departement.trim();
    }
    if (query.etiquetteDpe?.trim()) {
      const list = query.etiquetteDpe
        .split(',')
        .map((e) => e.trim().toUpperCase())
        .filter(Boolean);
      if (list.length === 1) {
        where.etiquetteDpe = list[0];
      } else if (list.length > 1) {
        where.etiquetteDpe = { in: list };
      }
    }
    if (query.categorie?.trim()) {
      where.categorie = query.categorie.trim().toUpperCase();
    }
    if (query.typeBatiment?.trim()) {
      where.typeBatiment = { contains: query.typeBatiment.trim(), mode: 'insensitive' };
    }
    if (query.energie?.trim()) {
      where.energieChauffage = { contains: query.energie.trim(), mode: 'insensitive' };
    }
    if (typeof query.surfaceMin === 'number' && Number.isFinite(query.surfaceMin) && query.surfaceMin > 0) {
      where.surface = { gte: query.surfaceMin };
    }
    if (query.search?.trim()) {
      const term = query.search.trim();
      where.OR = [
        { numeroDpe: { contains: term, mode: 'insensitive' } },
        { commune: { contains: term, mode: 'insensitive' } },
        { adresse: { contains: term, mode: 'insensitive' } },
        { secteurActivite: { contains: term, mode: 'insensitive' } },
      ];
    }

    const [total, data] = await Promise.all([
      this.prisma.bienDpeAdeme.count({ where }),
      this.prisma.bienDpeAdeme.findMany({
        where,
        orderBy: [
          { etiquetteDpe: 'desc' },
          { surface: 'desc' },
          { dateEtablissement: 'desc' },
        ],
        skip: (page - 1) * limit,
        take: limit,
        select: {
          id: true,
          numeroDpe: true,
          categorie: true,
          etiquetteDpe: true,
          etiquetteGes: true,
          typeBatiment: true,
          secteurActivite: true,
          surface: true,
          anneeConstruction: true,
          energieChauffage: true,
          consoKwhEpM2An: true,
          codeDepartement: true,
          codePostal: true,
          commune: true,
          adresse: true,
          dateEtablissement: true,
          createdAt: true,
        },
      }),
    ]);

    return { data, total, page, limit };
  }

  private async fetchEntreprisesByAddress(
    adresse: string | null,
    codePostal: string | null,
    commune: string | null,
  ): Promise<{ items: DpeEntrepriseMatch[]; total: number }> {
    const query = [adresse, codePostal, commune].filter(Boolean).join(' ').trim();
    if (!query) return { items: [], total: 0 };

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);
    try {
      const res = await fetch(
        `https://recherche-entreprises.api.gouv.fr/search?q=${encodeURIComponent(query)}&per_page=25`,
        { signal: controller.signal },
      );
      if (!res.ok) return { items: [], total: 0 };
      const payload = (await res.json()) as {
        total_results?: number;
        results?: Array<{
          siren?: string;
          nom_complet?: string;
          activite_principale?: string;
          siege?: { adresse?: string; code_postal?: string };
          dirigeants?: Array<{ nom?: string; prenoms?: string; qualite?: string }>;
        }>;
      };
      const items = (payload.results ?? [])
        .filter((r) => Boolean(r.siren && r.nom_complet))
        .filter((r) => !codePostal || !r.siege?.code_postal || r.siege.code_postal === codePostal)
        .map((r) => ({
          siren: r.siren!,
          nomComplet: r.nom_complet!,
          naf: r.activite_principale ?? null,
          adresse: r.siege?.adresse ?? null,
          dirigeants: (r.dirigeants ?? [])
            .slice(0, 3)
            .map((d) => [d.prenoms, d.nom, d.qualite ? `(${d.qualite})` : ''].filter(Boolean).join(' '))
            .filter(Boolean),
        }));
      return {
        items,
        total: typeof payload.total_results === 'number' ? Math.max(payload.total_results, items.length) : items.length,
      };
    } catch {
      return { items: [], total: 0 };
    } finally {
      clearTimeout(timer);
    }
  }

  async findOne(id: string): Promise<DpeDetailResponse> {
    const item = await this.prisma.bienDpeAdeme.findUnique({ where: { id } });
    if (!item) {
      throw new NotFoundException(`Bien DPE ${id} introuvable.`);
    }

    const raw = (item.donneesBrutes ?? {}) as Record<string, unknown>;
    const str = (key: string) => (typeof raw[key] === 'string' && raw[key].trim() ? raw[key].trim() : null);
    const num = (key: string) => {
      const val = Number(raw[key]);
      return raw[key] !== null && raw[key] !== undefined && Number.isFinite(val) ? val : null;
    };

    const isB2bCandidate =
      item.categorie === 'TERTIAIRE' || item.typeBatiment?.toLowerCase() === 'immeuble';
    const entreprisesResult = isB2bCandidate
      ? await this.fetchEntreprisesByAddress(item.adresse, item.codePostal, item.commune)
      : { items: [], total: 0 };

    return {
      ...item,
      details: {
        isolation: {
          enveloppe: str('qualite_isolation_enveloppe'),
          murs: str('qualite_isolation_murs'),
          menuiseries: str('qualite_isolation_menuiseries'),
          plancherBas: str('qualite_isolation_plancher_bas'),
        },
        deperditions: {
          murs: num('deperditions_murs'),
          planchersBas: num('deperditions_planchers_bas'),
          planchersHauts: num('deperditions_planchers_hauts'),
          baiesVitrees: num('deperditions_baies_vitrees'),
        },
        coutsAnnuels: {
          total5Usages: num('cout_total_5_usages'),
          chauffage: num('cout_chauffage'),
        },
        geopoint: str('_geopoint'),
        periodeConstruction: str('periode_construction'),
        methodeDpe: str('methode_application_dpe') ?? str('methode_dpe'),
      },
      entreprisesAdresse: entreprisesResult.items,
      totalEntreprisesAdresse: entreprisesResult.total,
    };
  }
}
