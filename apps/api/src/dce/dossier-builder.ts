import { ProfilActivite } from '@crm/db';
import { z } from 'zod';
import { ChecklistCroiseeItem, DceAnalyse } from './dce-checklist';

export const DossierVerificationSchema = z.object({
  pretADeposer: z.boolean().default(false),
  scorePreparation: z.number().min(0).max(100).default(50),
  anomalies: z
    .array(
      z.object({
        severite: z.enum(['BLOQUANT', 'ATTENTION']).default('ATTENTION'),
        message: z.string(),
      }),
    )
    .default([]),
  pointsValidationHumaine: z.array(z.string()).default([]),
});

export type DossierVerificationReport = z.infer<typeof DossierVerificationSchema>;

export interface OperationSummaryForDossier {
  objet: string;
  nomAcheteur: string;
  siretAcheteur: string | null;
  urlProfilAcheteur: string | null;
  dateLimiteReponse: Date | null;
  numeroConsultation: string | null;
}

export function buildDc1Markdown(
  op: OperationSummaryForDossier,
  profil: ProfilActivite | null,
): string {
  return [
    '# FORMULAIRE DC1 — LETTRE DE CANDIDATURE (PRÉ-REMPLI)',
    '',
    '> Document de travail généré automatiquement. Vérifier et signer avant dépôt sur la plateforme acheteur.',
    '',
    '## A — Identification du pouvoir adjudicateur / acheteur',
    `- **Organisme acheteur :** ${op.nomAcheteur}`,
    `- **SIRET acheteur :** ${op.siretAcheteur ?? 'À compléter'}`,
    `- **Objet de la consultation :** ${op.objet}`,
    `- **Référence consultation :** ${op.numeroConsultation ?? 'À compléter'}`,
    '',
    '## B — Identification du candidat',
    `- **Raison sociale :** ${profil?.raisonSociale ?? 'À compléter dans Mon Profil'}`,
    `- **SIREN / SIRET :** ${profil?.siret ?? profil?.siren ?? 'À compléter'}`,
    `- **Code NAF / APE :** ${profil?.codeNaf ?? 'À compléter'}`,
    `- **Adresse du siège :** ${profil?.adresseSiege ?? 'À compléter'}`,
    `- **Code postal / Commune :** ${[profil?.codePostal, profil?.commune].filter(Boolean).join(' ') || 'À compléter'}`,
    '',
    '## C — Engagements sur l’honneur',
    "- Le candidat déclare sur l'honneur ne pas entrer dans l'un des cas d'exclusion prévus aux articles L.2141-1 à L.2141-5 du Code de la commande publique.",
    '- **Mode de candidature :** Candidat unique (ou mandataire — à adapter si groupement).',
    '',
    `**Date :** ${new Date().toLocaleDateString('fr-FR')}    **Signature / Cachet :** ______________________`,
  ].join('\n');
}

export function buildDc2Markdown(
  op: OperationSummaryForDossier,
  profil: ProfilActivite | null,
): string {
  return [
    '# FORMULAIRE DC2 — DÉCLARATION DU CANDIDAT INDIVIDUEL (PRÉ-REMPLI)',
    '',
    '> Document de travail généré automatiquement. Vérifier et compléter les chiffres d’affaires avant dépôt.',
    '',
    '## 1 — Consultation concernée',
    `- **Acheteur :** ${op.nomAcheteur}`,
    `- **Objet :** ${op.objet}`,
    `- **Référence :** ${op.numeroConsultation ?? 'À compléter'}`,
    '',
    '## 2 — Identité & Capacités du candidat',
    `- **Raison sociale :** ${profil?.raisonSociale ?? 'À compléter'}`,
    `- **SIREN :** ${profil?.siren ?? 'À compléter'}`,
    `- **SIRET :** ${profil?.siret ?? 'À compléter'}`,
    `- **Corps d’état déclarés :** ${profil?.corpsEtat?.join(', ') || 'À compléter'}`,
    `- **Qualifications / Labels :** ${profil?.qualifications?.join(', ') || 'À compléter'}`,
    '',
    '## 3 — Capacités économiques & financières (à compléter)',
    '- **Chiffre d’affaires global N-1 :** ________________ € HT',
    '- **Chiffre d’affaires global N-2 :** ________________ € HT',
    '- **Chiffre d’affaires global N-3 :** ________________ € HT',
  ].join('\n');
}

export function buildChecklistControlMarkdown(input: {
  op: OperationSummaryForDossier;
  analyse: DceAnalyse | null;
  checklist: ChecklistCroiseeItem[];
  verification: DossierVerificationReport | null;
}): string {
  const lines: string[] = [
    `# CHECKLIST DE CONTRÔLE AVANT DÉPÔT — ${input.op.objet}`,
    '',
    `- **Acheteur :** ${input.op.nomAcheteur}`,
    `- **Plateforme de dépôt :** ${input.op.urlProfilAcheteur ?? 'Voir avis BOAMP'}`,
    `- **Date limite :** ${input.op.dateLimiteReponse ? input.op.dateLimiteReponse.toLocaleDateString('fr-FR') : input.analyse?.dateLimiteReponse ?? 'À vérifier dans le RC'}`,
    '',
    '## 1. État des pièces exigées vs Coffre-fort',
  ];

  for (const item of input.checklist) {
    lines.push(`- [${item.statut === 'OK' ? 'x' : ' '}] **${item.nom}** (${item.statut}) — ${item.message}`);
  }

  lines.push('', '## 2. Contrôle IA avant dépôt');
  if (input.verification) {
    lines.push(`- **Score de préparation :** ${input.verification.scorePreparation} / 100`);
    lines.push(`- **Prêt à déposer :** ${input.verification.pretADeposer ? 'OUI' : 'NON (anomalies à corriger)'}`);
    for (const anom of input.verification.anomalies) {
      lines.push(`- **[${anom.severite}]** ${anom.message}`);
    }
    if (input.verification.pointsValidationHumaine.length > 0) {
      lines.push('', '## 3. Actions humaines obligatoires avant clic final');
      for (const pt of input.verification.pointsValidationHumaine) {
        lines.push(`- [ ] ${pt}`);
      }
    }
  } else {
    lines.push('- Vérification IA non encore exécutée.');
  }

  lines.push(
    '',
    '## Rappels permanents (PLACE / AchatPublic)',
    '- [ ] Compléter et chiffrer le BPU / DQE / DPGF fourni dans le DCE.',
    '- [ ] Compléter et signer l’Acte d’Engagement (AE / ATTRI1).',
    '- [ ] Apposer la signature électronique (eIDAS / RGS) si exigée par le RC.',
  );

  return lines.join('\n');
}
