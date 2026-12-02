import { RoleIntervenant } from '@crm/shared';

export interface RoleClassification {
  role: RoleIntervenant;
  confiance: number;
  statutVerification: 'VALIDE' | 'A_VERIFIER';
}

const ARCHI_KEYWORDS = ['ARCHITECT', 'ARCHI', 'ATELIER D ARCHITECTURE', 'CABINET ARCHITECTURE'];
const MOEX_KEYWORDS = ['MOEX', 'OPC', 'MAITRISE D OEUVRE D EXECUTION', 'COORDINATION'];
const BET_KEYWORDS = ['BET', 'BUREAU D ETUDE', 'BUREAU ETUDE', 'FLUIDE', 'THERMIQUE', 'STRUCTURE', 'INGENIERIE'];
const BUILDER_KEYWORDS = ['BATIMENT', 'CONSTRUCTION', 'BTP', 'TRAVAUX', 'GENIE CIVIL', 'TP', 'ENTREPRISE'];

function normalizeForMatch(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function classifyIntervenantRole(input: {
  nomSociete: string;
  isMandataire?: boolean;
  lotIntitule?: string | null;
  objet?: string | null;
}): RoleClassification {
  const nameNorm = normalizeForMatch(input.nomSociete);
  const lotNorm = normalizeForMatch(input.lotIntitule ?? '');

  if (ARCHI_KEYWORDS.some((kw) => nameNorm.includes(kw) || lotNorm.includes(kw))) {
    return { role: RoleIntervenant.COTRAITANT_ARCHI, confiance: 0.92, statutVerification: 'VALIDE' };
  }

  if (MOEX_KEYWORDS.some((kw) => nameNorm.includes(kw) || lotNorm.includes(kw))) {
    return { role: RoleIntervenant.MOEX, confiance: 0.9, statutVerification: 'VALIDE' };
  }

  if (BET_KEYWORDS.some((kw) => nameNorm.includes(kw) || lotNorm.includes(kw))) {
    return { role: RoleIntervenant.BET, confiance: 0.88, statutVerification: 'VALIDE' };
  }

  if (input.isMandataire) {
    return { role: RoleIntervenant.MANDATAIRE, confiance: 0.95, statutVerification: 'VALIDE' };
  }

  if (BUILDER_KEYWORDS.some((kw) => nameNorm.includes(kw) || lotNorm.includes(kw))) {
    return { role: RoleIntervenant.MANDATAIRE, confiance: 0.78, statutVerification: 'VALIDE' };
  }

  return { role: RoleIntervenant.MANDATAIRE, confiance: 0.45, statutVerification: 'A_VERIFIER' };
}
