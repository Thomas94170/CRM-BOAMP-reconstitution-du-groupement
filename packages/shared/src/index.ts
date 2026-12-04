export enum UserRole {
  ADMIN = 'ADMIN',
  USER = 'USER',
}

export enum StadeOperation {
  CONSULTATION_OUVERTE = 'CONSULTATION_OUVERTE',
  CONCOURS = 'CONCOURS',
  MOE_ATTRIBUE = 'MOE_ATTRIBUE',
  MOEX_ATTRIBUE = 'MOEX_ATTRIBUE',
  TRAVAUX_ATTRIBUES = 'TRAVAUX_ATTRIBUES',
  CONCEPTION_REALISATION = 'CONCEPTION_REALISATION',
}

export enum RoleIntervenant {
  MANDATAIRE = 'MANDATAIRE',
  COTRAITANT_ARCHI = 'COTRAITANT_ARCHI',
  BET = 'BET',
  MOEX = 'MOEX',
  ACHETEUR = 'ACHETEUR',
}

export enum StatutCandidature {
  A_ETUDIER = 'A_ETUDIER',
  EN_CHIFFRAGE = 'EN_CHIFFRAGE',
  DEPOSEE = 'DEPOSEE',
  ABANDONNEE = 'ABANDONNEE',
}

export interface CandidatureDetail {
  id: string;
  operationId: string;
  statut: StatutCandidature;
  note: string | null;
  updatedAt: string;
}

export interface UserSession {
  id: string;
  email: string;
  name: string | null;
  role: UserRole;
  isFirstConnexion?: boolean;
}

export interface OperationBtpSummary {
  id: string;
  objet: string;
  nomAcheteur: string;
  siretAcheteur: string | null;
  codeDepartement: string | null;
  lieuExecution: string | null;
  stade: StadeOperation;
  montantTotal: number | null;
  eligible5m: boolean;
  dateNotification: string | null;
  famille: string | null;
  familleLibelle: string | null;
  procedureLibelle: string | null;
  dateLimiteReponse: string | null;
  urlAvis: string | null;
  urlProfilAcheteur: string | null;
  contactNom: string | null;
  contactEmail: string | null;
  contactTelephone: string | null;
  descripteurLibelles: string[];
  justifications: string[];
  candidature?: CandidatureDetail | null;
  avisCount: number;
  lotsCount: number;
  cpvCodes: string[];
  createdAt: string;
}

export interface LotDetail {
  id: string;
  numeroLot: string | null;
  intitule: string;
  montant: number | null;
  titulaireNom: string | null;
  titulaireSiret: string | null;
}

export interface AgenceLocaleDetail {
  id: string;
  siret: string;
  nomCommercial: string | null;
  adresse: string | null;
  codePostal: string | null;
  commune: string | null;
  codeDepartement: string | null;
  estSiege: boolean;
}

export interface IntervenantDetail {
  id: string;
  nomSociete: string;
  siret: string | null;
  lotId: string | null;
  role: string;
  confiance: number;
  statutVerification: string;
  verrouilleManuel?: boolean;
  distanceKm?: number | null;
  isSiegeParDefaut?: boolean;
  agenceLocale?: AgenceLocaleDetail | null;
  availableAgences?: AgenceLocaleDetail[];
}

export interface AvisMarcheDetail {
  id: string;
  idweb: string;
  numeroConsultation: string | null;
  nature: string;
  objet: string;
  cpv: string[];
  nomAcheteur: string;
  datePublication: Date;
  montant: number | null;
  famille: string | null;
  urlAvis: string | null;
  dateLimiteReponse: Date | null;
  annonceLie: string | null;
}

export interface OperationBtpDetail {
  id: string;
  objet: string;
  nomAcheteur: string;
  siretAcheteur: string | null;
  codeDepartement: string | null;
  lieuExecution: string | null;
  stade: string;
  montantTotal: number | null;
  eligible5m: boolean;
  dateNotification: Date | null;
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
  descripteurLibelles: string[];
  justifications: string[];
  caracteristiques: string | null;
  createdAt: Date;
  updatedAt: Date;
  avis: AvisMarcheDetail[];
  lots: LotDetail[];
  intervenants: IntervenantDetail[];
  contacts?: ContactDetail[];
}

export interface ContactDetail {
  id: string;
  operationId: string;
  agenceLocaleId: string | null;
  nomComplet: string;
  poste: string | null;
  email: string | null;
  telephone: string | null;
  linkedinUrl: string | null;
  notes: string | null;
  agenceLocale?: AgenceLocaleDetail | null;
}

export interface WatchlistSummary {
  id: string;
  nom: string;
  codeDepartements: string[];
  cpvPrefixes: string[];
  entreprisesSuivies: string[];
  montantMin: number;
  stadesCibles: string[];
  webhookUrl: string | null;
  actif: boolean;
  alertsCount?: number;
}

export interface AlertNotificationSummary {
  id: string;
  watchlistId: string;
  watchlistNom?: string;
  operationId: string;
  operationObjet?: string;
  operationStade?: string;
  operationMontant?: number | null;
  titre: string;
  message: string;
  lu: boolean;
  webhookSent: boolean;
  createdAt: string;
}

export interface RapprochementCandidatSummary {
  id: string;
  scoreHybride: number;
  scoreTrgm: number;
  scoreVector: number | null;
  statut: string;
  sourceOperation: {
    id: string;
    objet: string;
    nomAcheteur: string;
    stade: string;
    montantTotal: number | null;
  };
  targetOperation: {
    id: string;
    objet: string;
    nomAcheteur: string;
    stade: string;
    montantTotal: number | null;
  };
}

export type EstimatedPotential = 'POTENTIEL_5M' | 'TRANCHE_FNS';

export function estimateOperationPotential(input: {
  montantTotal: number | null | undefined;
  famille: string | null | undefined;
  stade: string;
  cpvCodes?: string[];
}): EstimatedPotential | null {
  if (input.montantTotal !== null && input.montantTotal !== undefined) {
    return null;
  }

  const famille = input.famille?.trim().toUpperCase();
  const isTravaux =
    input.stade === StadeOperation.TRAVAUX_ATTRIBUES ||
    input.stade === StadeOperation.CONCEPTION_REALISATION ||
    (input.cpvCodes ?? []).some((code) => code.startsWith('45'));

  if (famille === 'JOUE' && isTravaux) {
    return 'POTENTIEL_5M';
  }
  if (famille === 'FNS') {
    return 'TRANCHE_FNS';
  }
  return null;
}

function cleanCompanyNameForSearch(name: string): string {
  return name
    .replace(/\b(SASU|SAS|SARL|EURL|SELARL|SCOP|SCP|SNC|GIE|SA)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanCommuneForSearch(commune?: string | null): string | null {
  if (!commune) return null;
  const cleaned = commune
    .replace(/\b\d{5}\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned || /^\d+$/.test(cleaned)) return null;
  return cleaned;
}

export function buildLinkedInBooleanQuery(input: {
  nomSociete: string;
  role: string;
  commune?: string | null;
  codeDepartement?: string | null;
}): { query: string; url: string } {
  const company = cleanCompanyNameForSearch(input.nomSociete) || input.nomSociete.trim();
  const roleTitles =
    input.role === RoleIntervenant.ACHETEUR
      ? '("Directeur technique" OR "Directeur des travaux" OR "Responsable opérations" OR "Conducteur d\'opérations")'
      : input.role === RoleIntervenant.COTRAITANT_ARCHI ||
          input.role === RoleIntervenant.MOEX ||
          input.role === RoleIntervenant.BET
        ? '("Architecte" OR "Chef de projet" OR "Directeur de travaux" OR "Économiste")'
        : '("Directeur d\'agence" OR "Directeur de travaux" OR "Conducteur de travaux" OR "Responsable études de prix")';

  const parts: string[] = [`"${company}"`, roleTitles];
  const commune = cleanCommuneForSearch(input.commune);
  if (commune) {
    parts.push(`"${commune}"`);
  }

  const query = parts.join(' AND ');
  const url = `https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent(query)}`;
  return { query, url };
}

export function formatMontantEur(montant: number | null | undefined): string {
  if (montant === null || montant === undefined) return 'Non renseigné';
  return new Intl.NumberFormat('fr-FR', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0,
  }).format(montant);
}
