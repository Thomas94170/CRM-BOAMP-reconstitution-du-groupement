import { Injectable, Logger } from '@nestjs/common';

export interface SireneEtablissement {
  siret: string;
  nomCommercial: string | null;
  adresse: string | null;
  codePostal: string | null;
  commune: string | null;
  codeDepartement: string | null;
  latitude: number | null;
  longitude: number | null;
  etatAdministratif: string;
  estSiege: boolean;
}

export interface SireneEntrepriseResult {
  siren: string;
  nomComplet: string;
  naf: string | null;
  etablissements: SireneEtablissement[];
}

function normalizeQuery(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function parseCoord(val: unknown): number | null {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string' && val.trim()) {
    const n = Number(val);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function mapEtablissement(raw: Record<string, unknown>, fallbackSiege = false): SireneEtablissement | null {
  const siret = raw.siret ? String(raw.siret).trim() : '';
  if (!siret) return null;

  const enseignes = Array.isArray(raw.liste_enseignes) ? raw.liste_enseignes : [];
  const nomCommercial =
    enseignes[0] ? String(enseignes[0]).trim() : raw.nom_commercial ? String(raw.nom_commercial).trim() : null;

  const cp = raw.code_postal ? String(raw.code_postal).trim() : null;
  const dept = raw.departement
    ? String(raw.departement).trim()
    : cp && cp.length >= 2
      ? cp.slice(0, 2)
      : null;

  return {
    siret,
    nomCommercial,
    adresse: raw.adresse ? String(raw.adresse).trim() : null,
    codePostal: cp,
    commune: raw.libelle_commune ? String(raw.libelle_commune).trim() : null,
    codeDepartement: dept,
    latitude: parseCoord(raw.latitude),
    longitude: parseCoord(raw.longitude),
    etatAdministratif: raw.etat_administratif ? String(raw.etat_administratif).trim() : 'A',
    estSiege: Boolean(raw.est_siege ?? fallbackSiege),
  };
}

@Injectable()
export class RechercheEntreprisesClient {
  private readonly logger = new Logger(RechercheEntreprisesClient.name);
  private readonly cache = new Map<string, SireneEntrepriseResult | null>();
  private readonly baseUrl = 'https://recherche-entreprises.api.gouv.fr/search';

  async searchCompany(query: string): Promise<SireneEntrepriseResult | null> {
    const key = normalizeQuery(query);
    if (!key) return null;

    if (this.cache.has(key)) {
      return this.cache.get(key) ?? null;
    }

    try {
      const url = new URL(this.baseUrl);
      url.searchParams.set('q', query.trim());
      url.searchParams.set('per_page', '1');

      const res = await fetch(url.toString(), { headers: { Accept: 'application/json' } });
      if (!res.ok) {
        this.logger.warn(`Recherche Entreprises API HTTP ${res.status}`);
        return null;
      }

      const payload = (await res.json()) as { results?: Array<Record<string, unknown>> };
      const first = payload.results?.[0];
      if (!first || !first.siren) {
        this.cache.set(key, null);
        return null;
      }

      const bySiret = new Map<string, SireneEtablissement>();
      if (first.siege && typeof first.siege === 'object') {
        const mapped = mapEtablissement(first.siege as Record<string, unknown>, true);
        if (mapped) bySiret.set(mapped.siret, mapped);
      }

      if (Array.isArray(first.matching_etablissements)) {
        for (const item of first.matching_etablissements) {
          if (item && typeof item === 'object') {
            const mapped = mapEtablissement(item as Record<string, unknown>, false);
            if (mapped) bySiret.set(mapped.siret, mapped);
          }
        }
      }

      const result: SireneEntrepriseResult = {
        siren: String(first.siren).trim(),
        nomComplet: String(first.nom_complet ?? query).trim(),
        naf: first.activite_principale ? String(first.activite_principale).trim() : null,
        etablissements: Array.from(bySiret.values()),
      };

      this.cache.set(key, result);
      return result;
    } catch (err) {
      this.logger.warn(`Recherche Entreprises failed: ${err instanceof Error ? err.message : String(err)}`);
      return null;
    }
  }
}
