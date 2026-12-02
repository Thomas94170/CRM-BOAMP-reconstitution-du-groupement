export enum UserRole {
  ADMIN = 'ADMIN',
  USER = 'USER',
}

export enum StadeOperation {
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

export interface IntervenantDetail {
  id: string;
  nomSociete: string;
  siret: string | null;
  lotId: string | null;
  role: string;
  confiance: number;
  statutVerification: string;
}

export interface AvisMarcheDetail {
  id: string;
  idweb: string;
  nature: string;
  objet: string;
  cpv: string[];
  nomAcheteur: string;
  datePublication: Date;
  montant: number | null;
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
  createdAt: Date;
  updatedAt: Date;
  avis: AvisMarcheDetail[];
  lots: LotDetail[];
  intervenants: IntervenantDetail[];
}

export function formatMontantEur(montant: number | null | undefined): string {
  if (montant === null || montant === undefined) return 'Non renseigné';
  return new Intl.NumberFormat('fr-FR', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0,
  }).format(montant);
}
