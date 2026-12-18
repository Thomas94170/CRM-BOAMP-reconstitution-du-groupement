export type NatureProjetSitadel = 'LOGEMENT' | 'NON_RESIDENTIEL';

export type StatutPermisSitadel =
  | 'DEPOSE'
  | 'AUTORISE'
  | 'COMMENCE'
  | 'ACHEVE'
  | 'AUTRE';

export interface NormalizedPermisSitadel {
  numDau: string;
  typeDau: string;
  etatDau: number | null;
  statut: StatutPermisSitadel;
  natureProjet: NatureProjetSitadel;
  surfaceCreee: number;
  nbLogements: number;
  codeDepartement: string;
  departement: string | null;
  codeCommune: string | null;
  commune: string | null;
  codePostal: string | null;
  adresse: string | null;
  sirenDemandeur: string | null;
  denominationDemandeur: string | null;
  dateDepot: Date | null;
  dateAutorisation: Date | null;
  anneeDepot: number | null;
  donneesBrutes: Record<string, unknown>;
}

export function mapEtatDauToStatut(etatDau: number | null | undefined): StatutPermisSitadel {
  switch (etatDau) {
    case 1:
      return 'DEPOSE';
    case 2:
      return 'AUTORISE';
    case 4:
      return 'COMMENCE';
    case 5:
      return 'ACHEVE';
    default:
      return 'AUTRE';
  }
}

function toCleanString(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function toNumber(value: unknown): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return 0;
}

function toNullableInt(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const parsed = Number(value);
  return Number.isInteger(parsed) ? parsed : null;
}

function parseIsoDate(value: unknown): Date | null {
  const str = toCleanString(value);
  if (!str) return null;
  const date = new Date(str);
  return Number.isNaN(date.getTime()) ? null : date;
}

function extractSiren(row: Record<string, unknown>): string | null {
  const siren = toCleanString(row.SIREN_DEM);
  if (siren && /^\d{9}$/.test(siren)) return siren;
  const siret = toCleanString(row.SIRET_DEM);
  if (siret && /^\d{9,14}$/.test(siret)) return siret.slice(0, 9);
  return null;
}

export function normalizeSitadelRow(
  row: Record<string, unknown>,
  natureProjet: NatureProjetSitadel,
): NormalizedPermisSitadel | null {
  const numDau = toCleanString(row.NUM_DAU);
  const codeDepartement = toCleanString(row.DEP_CODE);
  if (!numDau || !codeDepartement) {
    return null;
  }

  const etatDau = toNullableInt(row.ETAT_DAU);
  const surfHab = toNumber(row.SURF_HAB_CREEE);
  const surfLoc = toNumber(row.SURF_LOC_CREEE);
  const surfaceCreee = Math.max(0, Number((surfHab + surfLoc).toFixed(2)));
  const nbLogements = Math.max(0, Math.trunc(toNumber(row.NB_LGT_TOT_CREES)));

  const adresseParts = [
    toCleanString(row.ADR_NUM_TER),
    toCleanString(row.ADR_LIBVOIE_TER),
    toCleanString(row.ADR_LIEUDIT_TER),
  ].filter((part): part is string => Boolean(part));

  return {
    numDau,
    typeDau: toCleanString(row.TYPE_DAU) ?? 'PC',
    etatDau,
    statut: mapEtatDauToStatut(etatDau),
    natureProjet,
    surfaceCreee,
    nbLogements,
    codeDepartement,
    departement: toCleanString(row.DEP_LIBELLE),
    codeCommune: toCleanString(row.COMM),
    commune: toCleanString(row.ADR_LOCALITE_TER),
    codePostal: toCleanString(row.ADR_CODPOST_TER),
    adresse: adresseParts.length > 0 ? adresseParts.join(' ') : null,
    sirenDemandeur: extractSiren(row),
    denominationDemandeur: toCleanString(row.DENOM_DEM),
    dateDepot: parseIsoDate(row.DR_DEPOT),
    dateAutorisation: parseIsoDate(row.DATE_REELLE_AUTORISATION),
    anneeDepot: toNullableInt(row.AN_DEPOT),
    donneesBrutes: row,
  };
}
