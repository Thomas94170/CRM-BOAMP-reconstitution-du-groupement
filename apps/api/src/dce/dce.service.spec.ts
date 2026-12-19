import { CategorieDocument } from '@crm/db';
import AdmZip from 'adm-zip';
import { buildCrossedChecklist, DceAnalyseSchema } from './dce-checklist';
import { DceService } from './dce.service';

describe('DceService & Coffre-fort checklist matching', () => {
  it('flags documents expiring before tender deadline and missing vault documents', () => {
    const analyse = DceAnalyseSchema.parse({
      dateLimiteReponse: '2026-07-15',
      visiteObligatoire: true,
      detailsVisite: 'Visite sur site le 02/07/2026',
      variantesAutorisees: false,
      criteresNotation: [{ critere: 'Valeur technique', ponderation: '60 %' }],
      piecesExigees: [
        { nom: 'Extrait Kbis', categorieCoffreFort: 'KBIS', obligatoire: true, precision: null },
        { nom: 'Attestation URSSAF', categorieCoffreFort: 'URSSAF', obligatoire: true, precision: null },
        { nom: 'Attestation Décennale', categorieCoffreFort: 'ASSURANCE_DECENNALE', obligatoire: true, precision: null },
        { nom: 'Mémoire technique', categorieCoffreFort: 'MEMOIRE_TECHNIQUE', obligatoire: true, precision: null },
      ],
      resumeObjet: 'Travaux CVC.',
    });

    const checklist = buildCrossedChecklist(
      analyse,
      [
        {
          id: 'doc-kbis',
          userId: 'u1',
          categorie: CategorieDocument.KBIS,
          titre: 'Kbis 2026',
          nomFichier: 'kbis.pdf',
          cheminStockage: 'u1/kbis.pdf',
          mimeType: 'application/pdf',
          tailleOctets: 100,
          dateEmission: null,
          dateValidite: new Date('2026-08-01'),
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        {
          id: 'doc-urssaf',
          userId: 'u1',
          categorie: CategorieDocument.URSSAF,
          titre: 'URSSAF T2',
          nomFichier: 'urssaf.pdf',
          cheminStockage: 'u1/urssaf.pdf',
          mimeType: 'application/pdf',
          tailleOctets: 100,
          dateEmission: null,
          dateValidite: new Date('2026-07-01'), // expires BEFORE 2026-07-15!
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ],
      new Date('2026-07-15T12:00:00Z'),
    );

    expect(checklist.map((c) => [c.nom, c.statut])).toEqual([
      ['Extrait Kbis', 'OK'],
      ['Attestation URSSAF', 'EXPIRE_AVANT_CLOTURE'],
      ['Attestation Décennale', 'MANQUANT'],
      ['Mémoire technique', 'A_PRODUIRE'],
    ]);
  });

  it('extracts text from ZIP DCE, runs mocked LLM extraction, and builds crossed checklist', async () => {
    const zip = new AdmZip();
    zip.addFile(
      'RC_Reglement_Consultation.txt',
      Buffer.from('Règlement de Consultation. Date limite : 2026-09-01. Pièces : Kbis, URSSAF, Mémoire technique.', 'utf8'),
    );

    const prismaMock = {
      candidature: {
        findUnique: jest.fn(async () => ({
          id: 'cand-1',
          operation: {
            id: 'op-1',
            objet: 'Rénovation énergétique collège',
            dateLimiteReponse: new Date('2026-09-01T12:00:00Z'),
          },
        })),
      },
      dossierDce: {
        upsert: jest.fn(async ({ create }: { create: Record<string, unknown> }) => ({
          id: 'dce-1',
          createdAt: new Date(),
          updatedAt: new Date(),
          ...create,
        })),
      },
      documentEntreprise: {
        findMany: jest.fn(async () => [
          {
            id: 'doc-kbis',
            userId: 'u1',
            categorie: CategorieDocument.KBIS,
            titre: 'Kbis valide',
            nomFichier: 'kbis.pdf',
            cheminStockage: 'u1/kbis.pdf',
            mimeType: 'application/pdf',
            tailleOctets: 100,
            dateEmission: null,
            dateValidite: new Date('2026-10-01'),
            createdAt: new Date(),
            updatedAt: new Date(),
          },
        ]),
      },
    };

    const llmMock = {
      extractStructured: jest.fn(async () => ({
        dateLimiteReponse: '2026-09-01',
        visiteObligatoire: false,
        detailsVisite: null,
        variantesAutorisees: true,
        criteresNotation: [{ critere: 'Prix', ponderation: '40 %' }],
        piecesExigees: [
          { nom: 'Kbis', categorieCoffreFort: 'KBIS', obligatoire: true, precision: null },
          { nom: 'URSSAF', categorieCoffreFort: 'URSSAF', obligatoire: true, precision: null },
        ],
        resumeObjet: 'Rénovation énergétique.',
      })),
    };

    const storageMock = {
      saveFile: jest.fn(async () => ({ storageKey: 'u1/dce.zip', size: 256 })),
    };

    const service = new DceService(
      prismaMock as never,
      llmMock as never,
      storageMock as never,
    );

    const res = await service.analyzeDce('u1', 'cand-1', [
      {
        originalname: 'DCE_complet.zip',
        mimetype: 'application/zip',
        size: zip.toBuffer().length,
        buffer: zip.toBuffer(),
      },
    ]);

    expect(llmMock.extractStructured).toHaveBeenCalledTimes(1);
    expect(res.dossier?.statutAnalyse).toBe('ANALYSE_OK');
    expect(res.checklistCroisee.map((c) => [c.nom, c.statut])).toEqual([
      ['Kbis', 'OK'],
      ['URSSAF', 'MANQUANT'],
    ]);
  });
});
