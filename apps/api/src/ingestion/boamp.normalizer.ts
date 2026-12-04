import { Prisma, StadeOperation } from '@crm/db';

export interface NormalizedBoampNotice {
  idweb: string;
  numeroConsultation: string | null;
  nature: string;
  objet: string;
  cpv: string[];
  descripteurLibelles: string[];
  justifications: string[];
  nomAcheteur: string;
  siretAcheteur: string | null;
  codeDepartement: string | null;
  lieuExecution: string | null;
  datePublication: Date;
  montant: number | null;
  stade: StadeOperation;
  famille: string | null;
  familleLibelle: string | null;
  typeProcedure: string | null;
  procedureLibelle: string | null;
  dateLimiteReponse: Date | null;
  dateFinDiffusion: Date | null;
  dureeMois: number | null;
  dateDebutPrestation: Date | null;
  urlAvis: string | null;
  urlProfilAcheteur: string | null;
  contactNom: string | null;
  contactFonction: string | null;
  contactEmail: string | null;
  contactTelephone: string | null;
  caracteristiques: string | null;
  annonceLie: string | null;
  donneesRaw: Prisma.InputJsonValue;
}

type JsonRecord = Record<string, unknown>;

function asRecord(value: unknown): JsonRecord | undefined {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as JsonRecord)
    : undefined;
}

function parseJsonIfString(value: unknown): JsonRecord {
  if (typeof value === 'string') {
    try {
      return asRecord(JSON.parse(value)) ?? {};
    } catch {
      return {};
    }
  }
  return asRecord(value) ?? {};
}

function firstNonEmptyString(...values: unknown[]): string | null {
  for (const value of values) {
    if (typeof value === 'string' && value.trim().length > 0) {
      return value.trim();
    }
    if (typeof value === 'number' && Number.isFinite(value)) {
      return String(value);
    }
  }
  return null;
}

function extractStringList(raw: unknown, splitDelimiters = false): string[] {
  if (Array.isArray(raw)) {
    return raw.map((item) => String(item).trim()).filter(Boolean);
  }
  if (typeof raw === 'string' && raw.trim().length > 0) {
    return splitDelimiters
      ? raw
          .split(/[,;\s]+/)
          .map((item) => item.trim())
          .filter(Boolean)
      : [raw.trim()];
  }
  return [];
}

function parseOptionalDate(value: unknown): Date | null {
  const str = firstNonEmptyString(value);
  if (!str) return null;
  const parsed = new Date(str);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function parseOptionalInt(value: unknown): number | null {
  if (typeof value === 'number' && Number.isInteger(value) && value > 0) {
    return value;
  }
  if (typeof value === 'string' && value.trim().length > 0) {
    const parsed = Number.parseInt(value.trim(), 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  }
  return null;
}

function extractDonneesBranch(donnees: JsonRecord): JsonRecord | undefined {
  for (const key of ['MAPA', 'FNSimple', 'FNS', 'JOUE']) {
    const candidate = asRecord(donnees[key]);
    if (candidate) return candidate;
  }
  for (const value of Object.values(donnees)) {
    const candidate = asRecord(value);
    if (candidate && (candidate.organisme || candidate.initial || candidate.attribution)) {
      return candidate;
    }
  }
  return undefined;
}

function extractFirstCode(raw: unknown): string | null {
  if (Array.isArray(raw)) {
    return firstNonEmptyString(...raw);
  }
  return firstNonEmptyString(raw);
}

function formatLieuExecution(record: JsonRecord, initial: JsonRecord | undefined): string | null {
  const direct = firstNonEmptyString(record.lieu_execution);
  if (direct) return direct;

  const description = asRecord(initial?.description);
  const lieuObj = asRecord(description?.lieuExecution) ?? asRecord(description?.lieuExecutionLivraison);
  if (!lieuObj) return null;

  const voie = firstNonEmptyString(asRecord(lieuObj.voie)?.nomvoie, lieuObj.voie);
  const cp = firstNonEmptyString(lieuObj.cp);
  const ville = firstNonEmptyString(lieuObj.ville);
  const cityPart = [cp, ville].filter(Boolean).join(' ');
  const parts = [voie, cityPart].filter(Boolean);
  return parts.length > 0 ? parts.join(', ') : null;
}

function parsePositiveNumber(value: unknown): number | null {
  if (typeof value === 'number') {
    return Number.isFinite(value) && value > 0 ? value : null;
  }
  if (typeof value === 'string') {
    const cleaned = Number(value.replace(/[^\d.,]/g, '').replace(',', '.'));
    return Number.isFinite(cleaned) && cleaned > 0 ? cleaned : null;
  }
  const rec = asRecord(value);
  if (rec && '#text' in rec) {
    return parsePositiveNumber(rec['#text']);
  }
  return null;
}

function collectKeyValues(node: unknown, targetKey: string, out: number[] = []): number[] {
  if (Array.isArray(node)) {
    for (const item of node) collectKeyValues(item, targetKey, out);
    return out;
  }
  const rec = asRecord(node);
  if (!rec) return out;
  for (const [key, val] of Object.entries(rec)) {
    if (key === targetKey) {
      const num = parsePositiveNumber(val);
      if (num !== null) out.push(num);
    } else if (typeof val === 'object' && val !== null) {
      collectKeyValues(val, targetKey, out);
    }
  }
  return out;
}

export function extractAmountFromDonnees(donnees: JsonRecord): number | null {
  const flatCandidates = [donnees.montant, donnees.valeur_marche];
  for (const candidate of flatCandidates) {
    const num = parsePositiveNumber(candidate);
    if (num !== null) return num;
  }

  // eForms: 1) cbc:TotalAmount in NoticeResult
  const totalAmounts = collectKeyValues(donnees, 'cbc:TotalAmount');
  if (totalAmounts.length > 0) {
    return totalAmounts[0];
  }

  // eForms: 2) sum of cbc:PayableAmount across lots/tenders
  const payableAmounts = collectKeyValues(donnees, 'cbc:PayableAmount');
  if (payableAmounts.length > 0) {
    return Number(payableAmounts.reduce((acc, v) => acc + v, 0).toFixed(2));
  }

  // eForms: 3) fallback estimated / framework maximum amounts
  for (const key of [
    'cbc:EstimatedOverallContractAmount',
    'efbc:OverallMaximumFrameworkContractsAmount',
    'cbc:MaximumValueAmount',
    'efbc:FrameworkMaximumAmount',
  ]) {
    const vals = collectKeyValues(donnees, key);
    if (vals.length > 0) {
      return Number(vals.reduce((acc, v) => acc + v, 0).toFixed(2));
    }
  }

  return null;
}

function extractAmount(record: JsonRecord, donnees: JsonRecord): number | null {
  for (const candidate of [record.montant, record.valeur_estimee]) {
    const num = parsePositiveNumber(candidate);
    if (num !== null) return num;
  }
  return extractAmountFromDonnees(donnees);
}

const JUSTIFICATION_LABELS: Record<string, string> = {
  DC1: 'Formulaire DC1',
  DC2: 'Formulaire DC2',
  DC4: 'Déclaration sous-traitance DC4',
  redressementJudiciaire: 'Attestation non-redressement judiciaire',
  article2141: 'Déclaration sur l’honneur (art. L2141)',
  articlesL5212: 'Obligation emploi travailleurs handicapés',
  articlesD8222: 'Attestation vigilance URSSAF',
  attestationObligationsFiscales: 'Attestation fiscale',
  chiffresAffaires: "Chiffres d'affaires",
  bilans: 'Bilans comptables',
  effectifs: 'Effectifs',
  risquesProfessionels: 'Assurance risques professionnels',
  listeTravaux: 'Références travaux',
  listeFournituresServices: 'Références fournitures / services',
  equipementTechnique: 'Moyens techniques / équipements',
  indicationTitresOperateur: 'Qualifications / titres opérateur',
  indicationTitresCadres: 'Titres / qualifications encadrement',
};

function extractJustifications(initial: JsonRecord | undefined): string[] {
  const raw = asRecord(initial?.justifications);
  if (!raw) return [];

  const result: string[] = [];
  for (const [key, value] of Object.entries(raw)) {
    if (key === 'justificationAutre') {
      const text = firstNonEmptyString(value);
      if (text) result.push(text);
      continue;
    }
    const label = JUSTIFICATION_LABELS[key];
    if (label) {
      result.push(label);
    }
  }
  return result;
}

export function inferStadeOperation(
  nature: string,
  objet: string,
  cpv: string[],
  typeMarche: string[] = [],
): StadeOperation {
  const upperNature = nature.toUpperCase();
  const upperObjet = objet.toUpperCase();

  if (upperNature.includes('APPEL_OFFRE')) return StadeOperation.CONSULTATION_OUVERTE;
  if (upperNature.includes('CONCOURS')) return StadeOperation.CONCOURS;
  if (upperObjet.includes('CONCEPTION-REALISATION') || upperObjet.includes('CONCEPTION REALISATION')) {
    return StadeOperation.CONCEPTION_REALISATION;
  }

  const hasTravauxCpv = cpv.some((code) => code.startsWith('45')) || typeMarche.includes('TRAVAUX');
  if (hasTravauxCpv) return StadeOperation.TRAVAUX_ATTRIBUES;

  const hasMoexHint = upperObjet.includes('MOEX') || upperObjet.includes('OPC');
  if (hasMoexHint) return StadeOperation.MOEX_ATTRIBUE;

  return StadeOperation.MOE_ATTRIBUE;
}

export function normalizeBoampRecord(record: JsonRecord): NormalizedBoampNotice | null {
  const idweb = firstNonEmptyString(record.idweb, record.id);
  const objet = firstNonEmptyString(record.objet);
  if (!idweb || !objet) return null;

  const donnees = parseJsonIfString(record.donnees);
  const branch = extractDonneesBranch(donnees);
  const organisme = asRecord(branch?.organisme);
  const initial = asRecord(branch?.initial);
  const description = asRecord(initial?.description);
  const delais = asRecord(initial?.delais);
  const duree = asRecord(initial?.duree);
  const renseignements = asRecord(initial?.renseignements) ?? asRecord(branch?.renseignements);
  const correspondant = asRecord(organisme?.correspondantPRM);
  const coord = asRecord(organisme?.coord);

  const nature = firstNonEmptyString(record.nature, record.type_avis) ?? 'ATTRIBUTION';
  const cpv = extractStringList(record.code_cpv ?? record.descripteur_code ?? record.cpv, true);
  const descripteurLibelles = extractStringList(record.descripteur_libelle);
  const nomAcheteur =
    firstNonEmptyString(record.nomacheteur, record.acheteur, organisme?.acheteurPublic) ?? 'Acheteur non précisé';
  const siretAcheteur = firstNonEmptyString(record.siret_acheteur, organisme?.codeIdentificationNational);

  const typeMarche = Array.isArray(record.type_marche)
    ? record.type_marche.map((t) => String(t).toUpperCase())
    : [];

  const codeDepartement =
    extractFirstCode(record.code_departement_prestation) ??
    extractFirstCode(record.code_departement ?? record.departement);
  const lieuExecution = formatLieuExecution(record, initial);
  const datePublication = parseOptionalDate(record.dateparution ?? record.date_publication) ?? new Date();

  const montant = extractAmount(record, donnees);
  const stade = inferStadeOperation(nature, objet, cpv, typeMarche);

  const civilite = firstNonEmptyString(correspondant?.civilite);
  const rawContactNom = firstNonEmptyString(correspondant?.nom);
  const contactNom = rawContactNom ? [civilite, rawContactNom].filter(Boolean).join(' ') : null;

  const annoncesAnterieures = Array.isArray(record.annonces_anterieures)
    ? firstNonEmptyString(...record.annonces_anterieures)
    : firstNonEmptyString(record.annonces_anterieures);

  const enrichedDonneesRaw =
    Object.keys(donnees).length > 0
      ? {
          ...donnees,
          ...(record.titulaire && !donnees.titulaire ? { titulaire: record.titulaire } : {}),
        }
      : record;

  return {
    idweb,
    numeroConsultation: firstNonEmptyString(record.contractfolderid, renseignements?.idMarche),
    nature,
    objet,
    cpv,
    descripteurLibelles,
    justifications: extractJustifications(initial),
    nomAcheteur,
    siretAcheteur,
    codeDepartement,
    lieuExecution,
    datePublication,
    montant,
    stade,
    famille: firstNonEmptyString(record.famille),
    familleLibelle: firstNonEmptyString(record.famille_libelle),
    typeProcedure: firstNonEmptyString(record.type_procedure),
    procedureLibelle: firstNonEmptyString(record.procedure_libelle),
    dateLimiteReponse: parseOptionalDate(
      record.datelimitereponse ?? delais?.receptionOffres ?? delais?.receptCandidatures,
    ),
    dateFinDiffusion: parseOptionalDate(record.datefindiffusion),
    dureeMois: parseOptionalInt(duree?.nbMois),
    dateDebutPrestation: parseOptionalDate(duree?.dateDebutPrestation),
    urlAvis: firstNonEmptyString(record.url_avis),
    urlProfilAcheteur: firstNonEmptyString(organisme?.urlProfilAcheteur, coord?.url),
    contactNom,
    contactFonction: firstNonEmptyString(correspondant?.fonc),
    contactEmail: firstNonEmptyString(coord?.mel),
    contactTelephone: firstNonEmptyString(coord?.tel),
    caracteristiques: firstNonEmptyString(asRecord(description?.caracteristiques)?.principales),
    annonceLie: firstNonEmptyString(record.annonce_lie, annoncesAnterieures),
    donneesRaw: enrichedDonneesRaw as Prisma.InputJsonValue,
  };
}
