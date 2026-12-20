import { CategorieDocument, DocumentEntreprise } from '@crm/db';
import { z } from 'zod';
import { isDocumentValidAtDate } from '../coffre-fort/document-validity';

export const CategorieCoffreFortMatchSchema = z.enum([
  'KBIS',
  'URSSAF',
  'ATTESTATION_FISCALE',
  'ASSURANCE_DECENNALE',
  'QUALIFICATION',
  'CV_MOYENS',
  'MEMOIRE_TECHNIQUE',
  'FORMULAIRE',
  'AUTRE',
]);

export const DceAnalyseSchema = z.object({
  dateLimiteReponse: z.string().nullable().default(null),
  visiteObligatoire: z.boolean().default(false),
  detailsVisite: z.string().nullable().default(null),
  variantesAutorisees: z.boolean().nullable().default(null),
  criteresNotation: z
    .array(
      z.object({
        critere: z.string(),
        ponderation: z.string().nullable().default(null),
      }),
    )
    .default([]),
  piecesExigees: z
    .array(
      z.object({
        nom: z.string(),
        categorieCoffreFort: CategorieCoffreFortMatchSchema.default('AUTRE'),
        obligatoire: z.boolean().default(true),
        precision: z.string().nullable().default(null),
      }),
    )
    .default([]),
  resumeObjet: z.string().default(''),
});

export type DceAnalyse = z.infer<typeof DceAnalyseSchema>;

export type StatutPieceChecklist =
  | 'OK'
  | 'EXPIRE_AVANT_CLOTURE'
  | 'MANQUANT'
  | 'A_PRODUIRE';

export interface ChecklistCroiseeItem {
  nom: string;
  categorieCoffreFort: z.infer<typeof CategorieCoffreFortMatchSchema>;
  obligatoire: boolean;
  precision: string | null;
  statut: StatutPieceChecklist;
  message: string;
  documentId: string | null;
  documentTitre: string | null;
  documentDateValidite: string | null;
}

const VAULT_CATEGORIES = new Set<string>([
  CategorieDocument.KBIS,
  CategorieDocument.URSSAF,
  CategorieDocument.ATTESTATION_FISCALE,
  CategorieDocument.ASSURANCE_DECENNALE,
  CategorieDocument.QUALIFICATION,
  CategorieDocument.CV_MOYENS,
]);

export function buildCrossedChecklist(
  analyse: DceAnalyse,
  documents: DocumentEntreprise[],
  deadlineDate: Date,
): ChecklistCroiseeItem[] {
  return analyse.piecesExigees.map((piece) => {
    if (!VAULT_CATEGORIES.has(piece.categorieCoffreFort)) {
      return {
        nom: piece.nom,
        categorieCoffreFort: piece.categorieCoffreFort,
        obligatoire: piece.obligatoire,
        precision: piece.precision,
        statut: 'A_PRODUIRE',
        message: 'Pièce spécifique à préparer / compléter pour ce marché.',
        documentId: null,
        documentTitre: null,
        documentDateValidite: null,
      };
    }

    const matchingDocs = documents.filter((d) => d.categorie === piece.categorieCoffreFort);
    if (matchingDocs.length === 0) {
      return {
        nom: piece.nom,
        categorieCoffreFort: piece.categorieCoffreFort,
        obligatoire: piece.obligatoire,
        precision: piece.precision,
        statut: 'MANQUANT',
        message: `Absent du Coffre-fort (${piece.categorieCoffreFort}).`,
        documentId: null,
        documentTitre: null,
        documentDateValidite: null,
      };
    }

    const validDoc = matchingDocs.find((d) => isDocumentValidAtDate(d.dateValidite, deadlineDate));
    if (validDoc) {
      return {
        nom: piece.nom,
        categorieCoffreFort: piece.categorieCoffreFort,
        obligatoire: piece.obligatoire,
        precision: piece.precision,
        statut: 'OK',
        message: validDoc.dateValidite
          ? `Valide jusqu'au ${validDoc.dateValidite.toLocaleDateString('fr-FR')}.`
          : 'Disponible dans le Coffre-fort.',
        documentId: validDoc.id,
        documentTitre: validDoc.titre,
        documentDateValidite: validDoc.dateValidite ? validDoc.dateValidite.toISOString() : null,
      };
    }

    const latestDoc = matchingDocs[0];
    return {
      nom: piece.nom,
      categorieCoffreFort: piece.categorieCoffreFort,
      obligatoire: piece.obligatoire,
      precision: piece.precision,
      statut: 'EXPIRE_AVANT_CLOTURE',
      message: `Expire le ${latestDoc.dateValidite?.toLocaleDateString('fr-FR') ?? '?'} (avant la date limite du marché).`,
      documentId: latestDoc.id,
      documentTitre: latestDoc.titre,
      documentDateValidite: latestDoc.dateValidite ? latestDoc.dateValidite.toISOString() : null,
    };
  });
}
