export type CategorieDpe = 'LOGEMENT' | 'TERTIAIRE';

export interface NormalizedBienDpeAdeme {
  numeroDpe: string;
  categorie: CategorieDpe;
  etiquetteDpe: string;
  etiquetteGes: string | null;
  typeBatiment: string | null;
  secteurActivite: string | null;
  surface: number;
  anneeConstruction: number | null;
  energieChauffage: string | null;
  consoKwhEpM2An: number | null;
  codeDepartement: string;
  codePostal: string | null;
  commune: string | null;
  adresse: string | null;
  dateEtablissement: Date | null;
  donneesBrutes: Record<string, unknown>;
}

function toCleanString(value: unknown): string | null {
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function toNullableNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function toNullableInt(value: unknown): number | null {
  const num = toNullableNumber(value);
  return num !== null ? Math.trunc(num) : null;
}

function parseIsoDate(value: unknown): Date | null {
  const str = toCleanString(value);
  if (!str) return null;
  const date = new Date(str);
  return Number.isNaN(date.getTime()) ? null : date;
}

function extractDepartement(row: Record<string, unknown>): string | null {
  const banDep = toCleanString(row.code_departement_ban);
  if (banDep) return banDep;
  const cp = toCleanString(row.code_postal_ban) ?? toCleanString(row.code_postal_brut);
  if (cp && /^\d{5}$/.test(cp)) {
    return cp.startsWith('97') || cp.startsWith('98') ? cp.slice(0, 3) : cp.slice(0, 2);
  }
  return null;
}

export function normalizeAdemeDpeRow(
  row: Record<string, unknown>,
  categorie: CategorieDpe,
): NormalizedBienDpeAdeme | null {
  const numeroDpe = toCleanString(row.numero_dpe);
  const etiquetteDpe = toCleanString(row.etiquette_dpe)?.toUpperCase();
  const codeDepartement = extractDepartement(row);

  if (!numeroDpe || !etiquetteDpe || !codeDepartement) {
    return null;
  }

  const surface =
    toNullableNumber(row.surface_habitable_logement) ??
    toNullableNumber(row.surface_utile) ??
    toNullableNumber(row.surface_shon) ??
    0;

  const consoKwhEpM2An =
    toNullableNumber(row.conso_5_usages_par_m2_ep) ?? toNullableNumber(row.conso_kwhep_m2_an);

  return {
    numeroDpe,
    categorie,
    etiquetteDpe,
    etiquetteGes: toCleanString(row.etiquette_ges)?.toUpperCase() ?? null,
    typeBatiment:
      toCleanString(row.type_batiment) ??
      (categorie === 'TERTIAIRE' ? 'tertiaire' : null),
    secteurActivite: toCleanString(row.secteur_activite),
    surface: Math.max(0, Number(surface.toFixed(2))),
    anneeConstruction: toNullableInt(row.annee_construction),
    energieChauffage: toCleanString(row.type_energie_principale_chauffage),
    consoKwhEpM2An: consoKwhEpM2An !== null ? Number(consoKwhEpM2An.toFixed(1)) : null,
    codeDepartement,
    codePostal: toCleanString(row.code_postal_ban) ?? toCleanString(row.code_postal_brut),
    commune: toCleanString(row.nom_commune_ban) ?? toCleanString(row.nom_commune_brut),
    adresse:
      toCleanString(row.adresse_ban) ??
      toCleanString(row.adresse_complete_brut) ??
      toCleanString(row.adresse_brut),
    dateEtablissement: parseIsoDate(row.date_etablissement_dpe),
    donneesBrutes: row,
  };
}
