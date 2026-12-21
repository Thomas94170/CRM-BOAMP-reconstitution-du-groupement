import { CORPS_ETAT_CATALOG } from '../onboarding/naf-mapping';

export interface ProfilMatchingInput {
  corpsEtat: string[];
  departements: string[];
  budgetMin: number | null;
  budgetMax: number | null;
  surfaceMinM2: number | null;
  motsCles: string[];
}

export interface ScoreResult {
  score: number;
  reasons: string[];
}

const RENOVATION_CORPS_ETAT = new Set([
  'CVC_PLOMBERIE',
  'ITE_ISOLATION',
  'MENUISERIE',
  'COUVERTURE_ETANCHEITE',
  'ELECTRICITE',
  'PEINTURE',
  'MAITRISE_OEUVRE',
]);

function collectProfileKeywords(profil: ProfilMatchingInput): string[] {
  const keywords = new Set<string>();
  for (const code of profil.corpsEtat) {
    const item = CORPS_ETAT_CATALOG.find((c) => c.code === code);
    if (item) {
      for (const kw of item.keywords) {
        keywords.add(kw.toLowerCase());
      }
    }
  }
  for (const custom of profil.motsCles) {
    const trimmed = custom.trim().toLowerCase();
    if (trimmed) keywords.add(trimmed);
  }
  return Array.from(keywords);
}

export function scoreBoampOperation(
  op: {
    objet: string;
    codeDepartement: string | null;
    montantTotal: number | null;
    stade: string;
    descripteurLibelles: string[];
    dateLimiteReponse: Date | null;
  },
  profil: ProfilMatchingInput,
): ScoreResult {
  let score = 0;
  const reasons: string[] = [];

  if (profil.departements.length === 0) {
    score += 15;
  } else if (op.codeDepartement && profil.departements.includes(op.codeDepartement)) {
    score += 35;
    reasons.push(`Département ${op.codeDepartement}`);
  }

  const keywords = collectProfileKeywords(profil);
  const haystack = `${op.objet} ${op.descripteurLibelles.join(' ')}`.toLowerCase();
  const matchedKeywords = keywords.filter((kw) => haystack.includes(kw));
  if (matchedKeywords.length > 0) {
    score += Math.min(40, 20 + matchedKeywords.length * 10);
    reasons.push(`Métier : ${matchedKeywords.slice(0, 2).join(', ')}`);
  } else if (profil.corpsEtat.length === 0) {
    score += 15;
  }

  const hasBudgetBounds = profil.budgetMin !== null || profil.budgetMax !== null;
  if (!hasBudgetBounds) {
    score += 15;
  } else if (op.montantTotal !== null) {
    const minOk = profil.budgetMin === null || op.montantTotal >= profil.budgetMin;
    const maxOk = profil.budgetMax === null || op.montantTotal <= profil.budgetMax;
    if (minOk && maxOk) {
      score += 15;
      reasons.push('Budget compatible');
    }
  } else {
    score += 8;
  }

  if (op.stade === 'CONSULTATION_OUVERTE') {
    if (!op.dateLimiteReponse || op.dateLimiteReponse.getTime() >= Date.now()) {
      score += 10;
      reasons.push('Consultation ouverte');
    }
  }

  return { score: Math.min(100, score), reasons };
}

export function scoreSitadelPermis(
  permis: {
    codeDepartement: string;
    surfaceCreee: number;
    natureProjet: string;
    sirenDemandeur: string | null;
    nbLogements: number;
  },
  profil: ProfilMatchingInput,
): ScoreResult {
  let score = 0;
  const reasons: string[] = [];

  if (profil.departements.length === 0) {
    score += 15;
  } else if (profil.departements.includes(permis.codeDepartement)) {
    score += 40;
    reasons.push(`Département ${permis.codeDepartement}`);
  }

  const minSurface = profil.surfaceMinM2 ?? 0;
  if (permis.surfaceCreee >= minSurface) {
    score += 25;
    if (permis.surfaceCreee > 0) {
      reasons.push(`Surface ${Math.round(permis.surfaceCreee)} m²`);
    }
  }

  if (permis.sirenDemandeur) {
    score += 20;
    reasons.push('Promoteur / Entreprise identifiée');
  }

  if (permis.natureProjet === 'NON_RESIDENTIEL' || permis.nbLogements >= 5) {
    score += 15;
    reasons.push(
      permis.natureProjet === 'NON_RESIDENTIEL'
        ? 'Local non résidentiel'
        : `${permis.nbLogements} logements`,
    );
  } else {
    score += 5;
  }

  return { score: Math.min(100, score), reasons };
}

export function scoreDpeBien(
  bien: {
    codeDepartement: string;
    etiquetteDpe: string;
    categorie: string;
    surface: number;
    energieChauffage: string | null;
  },
  profil: ProfilMatchingInput,
): ScoreResult {
  let score = 0;
  const reasons: string[] = [];

  if (profil.departements.length === 0) {
    score += 15;
  } else if (profil.departements.includes(bien.codeDepartement)) {
    score += 35;
    reasons.push(`Département ${bien.codeDepartement}`);
  }

  const hasRenoTrade =
    profil.corpsEtat.length === 0 ||
    profil.corpsEtat.some((code) => RENOVATION_CORPS_ETAT.has(code));
  if (hasRenoTrade) {
    score += 30;
    reasons.push('Compatible rénovation énergétique');
  }

  if (bien.etiquetteDpe === 'G') {
    score += 20;
    reasons.push('Passoire G');
  } else if (bien.etiquetteDpe === 'F') {
    score += 15;
    reasons.push('Passoire F');
  } else {
    score += 8;
    reasons.push(`Étiquette ${bien.etiquetteDpe}`);
  }

  const minSurface = profil.surfaceMinM2 ?? 0;
  if (bien.surface >= minSurface) {
    score += 15;
    if (bien.categorie === 'TERTIAIRE') {
      reasons.push(`Tertiaire ${Math.round(bien.surface)} m²`);
    }
  }

  return { score: Math.min(100, score), reasons };
}
