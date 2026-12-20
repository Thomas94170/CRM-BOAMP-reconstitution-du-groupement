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

  it('generates DC1/DC2 + memoire, verifies dossier, and exports a valid structured ZIP', async () => {
    const validAnalyse = {
      dateLimiteReponse: '2026-10-01',
      visiteObligatoire: false,
      detailsVisite: null,
      variantesAutorisees: true,
      criteresNotation: [{ critere: 'Valeur technique', ponderation: '60 %' }],
      piecesExigees: [
        { nom: 'Kbis', categorieCoffreFort: 'KBIS', obligatoire: true, precision: null },
      ],
      resumeObjet: 'Travaux CVC.',
    };

    const dossierState: Record<string, unknown> = {
      id: 'dce-1',
      candidatureId: 'cand-1',
      texteExtrait: 'CCTP CVC installation pompe à chaleur',
      analyseJson: validAnalyse,
      statutAnalyse: 'ANALYSE_OK',
      brouillonMemoire: null,
      rapportVerificationJson: null,
    };

    const prismaMock = {
      candidature: {
        findUnique: jest.fn(async () => ({
          id: 'cand-1',
          dossierDce: dossierState,
          operation: {
            id: 'op-1',
            objet: 'Rénovation CVC Mairie',
            nomAcheteur: 'Ville Test',
            siretAcheteur: '21750001600019',
            urlProfilAcheteur: 'https://www.marches-publics.gouv.fr',
            dateLimiteReponse: new Date('2026-10-01T12:00:00Z'),
            avis: [{ numeroConsultation: '2026-CVC-01' }],
          },
        })),
      },
      profilActivite: {
        findUnique: jest.fn(async () => ({
          raisonSociale: 'CVC EXPERT SAS',
          siren: '552081317',
          siret: '55208131700014',
          codeNaf: '43.22B',
          adresseSiege: '10 Rue de la Paix',
          codePostal: '75002',
          commune: 'PARIS',
          corpsEtat: ['CVC_PLOMBERIE'],
          qualifications: ['RGE'],
        })),
      },
      documentEntreprise: {
        findMany: jest.fn(async () => [
          {
            id: 'doc-kbis',
            userId: 'u1',
            categorie: CategorieDocument.KBIS,
            titre: 'Kbis',
            nomFichier: 'kbis.pdf',
            cheminStockage: 'u1/kbis.pdf',
            mimeType: 'application/pdf',
            tailleOctets: 12,
            dateEmission: null,
            dateValidite: new Date('2026-11-01'),
            createdAt: new Date(),
            updatedAt: new Date(),
          },
        ]),
      },
      referenceChantier: {
        findMany: jest.fn(async () => [
          {
            id: 'ref-1',
            titre: 'Chaufferie École',
            maitreOuvrage: 'Ville A',
            montant: 150000,
            annee: 2025,
            description: 'PAC air/eau',
          },
        ]),
      },
      dossierDce: {
        upsert: jest.fn(async ({ update }: { update: Record<string, unknown> }) => {
          Object.assign(dossierState, update);
          return dossierState;
        }),
        update: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
          Object.assign(dossierState, data);
          return dossierState;
        }),
      },
    };

    const llmMock = {
      generateText: jest.fn(async () => '# Mémoire Technique\n\nMéthodologie CVC...'),
      extractStructured: jest.fn(async () => ({
        pretADeposer: true,
        scorePreparation: 92,
        anomalies: [],
        pointsValidationHumaine: ['Signer AE'],
      })),
    };

    const storageMock = {
      readFile: jest.fn(async () => Buffer.from('PDF-KBIS-CONTENT')),
    };

    const service = new DceService(
      prismaMock as never,
      llmMock as never,
      storageMock as never,
    );

    const gen = await service.generateDossier('u1', 'cand-1');
    expect(gen.dc1Markdown).toContain('CVC EXPERT SAS');
    expect(gen.dc2Markdown).toContain('552081317');
    expect(gen.brouillonMemoire).toContain('Mémoire Technique');

    const report = await service.verifyDossier('u1', 'cand-1');
    expect(report.pretADeposer).toBe(true);
    expect(report.scorePreparation).toBe(92);

    const exported = await service.exportDossierZip('u1', 'cand-1');
    expect(exported.filename).toMatch(/\.zip$/);

    const zip = new AdmZip(exported.buffer);
    const entryNames = zip.getEntries().map((e) => e.entryName);
    expect(entryNames).toContain('01_Candidature_DC1_DC2/DC1_Lettre_Candidature.md');
    expect(entryNames).toContain('01_Candidature_DC1_DC2/DC2_Declaration_Candidat.md');
    expect(entryNames).toContain('02_Pieces_Administratives/KBIS_kbis.pdf');
    expect(entryNames).toContain('03_Memoire_Technique_Brouillon/Memoire_Technique_Brouillon.md');
    expect(entryNames).toContain('CHECKLIST_CONTROLE.md');
  });
});
