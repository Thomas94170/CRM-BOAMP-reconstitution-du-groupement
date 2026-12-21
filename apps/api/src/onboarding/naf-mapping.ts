export interface CorpsEtatCatalogItem {
  code: string;
  label: string;
  cpvPrefixes: string[];
  keywords: string[];
}

export const CORPS_ETAT_CATALOG: CorpsEtatCatalogItem[] = [
  {
    code: 'GROS_OEUVRE',
    label: 'Maçonnerie / Gros œuvre',
    cpvPrefixes: ['4521', '4522', '4526'],
    keywords: ['gros oeuvre', 'maçonnerie', 'béton', 'fondations', 'structure'],
  },
  {
    code: 'CVC_PLOMBERIE',
    label: 'Plomberie / CVC / Thermique',
    cpvPrefixes: ['4533'],
    keywords: ['plomberie', 'cvc', 'chauffage', 'climatisation', 'ventilation', 'pompe à chaleur'],
  },
  {
    code: 'ELECTRICITE',
    label: 'Électricité / Courants forts & faibles',
    cpvPrefixes: ['4531'],
    keywords: ['électricité', 'câblage', 'tableau électrique', 'éclairage'],
  },
  {
    code: 'ITE_ISOLATION',
    label: 'Isolation / ITE / Rénovation énergétique',
    cpvPrefixes: ['4532'],
    keywords: ['isolation', 'ite', 'thermique', 'ravalement', 'façade'],
  },
  {
    code: 'MENUISERIE',
    label: 'Menuiserie / Fermetures / Vitrerie',
    cpvPrefixes: ['4542'],
    keywords: ['menuiserie', 'fenêtre', 'porte', 'serrurerie', 'vitrerie'],
  },
  {
    code: 'CARRELAGE_SOLS',
    label: 'Carrelage / Revêtements de sols',
    cpvPrefixes: ['4543'],
    keywords: ['carrelage', 'sol', 'parquet', 'faïence'],
  },
  {
    code: 'PEINTURE',
    label: 'Peinture / Plâtrerie / Finitions',
    cpvPrefixes: ['4544', '4541'],
    keywords: ['peinture', 'plâtrerie', 'cloison', 'faux plafond'],
  },
  {
    code: 'COUVERTURE_ETANCHEITE',
    label: 'Couverture / Charpente / Étanchéité',
    cpvPrefixes: ['4526'],
    keywords: ['couverture', 'toiture', 'charpente', 'étanchéité', 'zinguerie'],
  },
  {
    code: 'VRD_TP',
    label: 'VRD / Terrassement / Travaux publics',
    cpvPrefixes: ['4511', '4523'],
    keywords: ['vrd', 'terrassement', 'voirie', 'assainissement', 'réseaux'],
  },
  {
    code: 'MAITRISE_OEUVRE',
    label: "Maîtrise d'œuvre / Architecture / BET",
    cpvPrefixes: ['7120', '7130', '7150'],
    keywords: ["maîtrise d'oeuvre", 'architecture', 'bureau études', 'opc', 'ingénierie'],
  },
];

const NAF_TO_CORPS_ETAT: Record<string, string[]> = {
  '4120A': ['GROS_OEUVRE'],
  '4120B': ['GROS_OEUVRE'],
  '4211Z': ['VRD_TP'],
  '4221Z': ['VRD_TP'],
  '4299Z': ['VRD_TP'],
  '4311Z': ['VRD_TP', 'GROS_OEUVRE'],
  '4312A': ['VRD_TP'],
  '4321A': ['ELECTRICITE'],
  '4321B': ['ELECTRICITE'],
  '4322A': ['CVC_PLOMBERIE'],
  '4322B': ['CVC_PLOMBERIE', 'ITE_ISOLATION'],
  '4329A': ['ITE_ISOLATION'],
  '4331Z': ['PEINTURE'],
  '4332A': ['MENUISERIE'],
  '4332B': ['MENUISERIE'],
  '4333Z': ['CARRELAGE_SOLS'],
  '4334Z': ['PEINTURE'],
  '4391A': ['COUVERTURE_ETANCHEITE'],
  '4391B': ['COUVERTURE_ETANCHEITE'],
  '4399A': ['COUVERTURE_ETANCHEITE'],
  '4399C': ['GROS_OEUVRE'],
  '7111Z': ['MAITRISE_OEUVRE'],
  '7112B': ['MAITRISE_OEUVRE'],
};

export function suggestCorpsEtatFromNaf(codeNaf: string | null | undefined): string[] {
  if (!codeNaf) return [];
  const normalized = codeNaf.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (NAF_TO_CORPS_ETAT[normalized]) {
    return NAF_TO_CORPS_ETAT[normalized];
  }
  if (normalized.startsWith('4322')) return ['CVC_PLOMBERIE'];
  if (normalized.startsWith('4321')) return ['ELECTRICITE'];
  if (normalized.startsWith('4329')) return ['ITE_ISOLATION'];
  if (normalized.startsWith('4332')) return ['MENUISERIE'];
  if (normalized.startsWith('4391')) return ['COUVERTURE_ETANCHEITE'];
  if (normalized.startsWith('41') || normalized.startsWith('4399')) return ['GROS_OEUVRE'];
  if (normalized.startsWith('42') || normalized.startsWith('431')) return ['VRD_TP'];
  if (normalized.startsWith('711')) return ['MAITRISE_OEUVRE'];
  return [];
}

export function deriveCpvPrefixesFromCorpsEtat(corpsEtat: string[]): string[] {
  const set = new Set<string>();
  for (const code of corpsEtat) {
    const item = CORPS_ETAT_CATALOG.find((c) => c.code === code);
    if (item) {
      for (const prefix of item.cpvPrefixes) {
        set.add(prefix);
      }
    }
  }
  return Array.from(set);
}
