import { StadeOperation } from '@crm/db';
import { estimateOperationPotential } from '@crm/shared';
import { normalizeBoampRecord } from '../src/ingestion/boamp.normalizer';
import { IngestionService } from '../src/ingestion/ingestion.service';
import { BoampClient } from '../src/ingestion/boamp.client';
import { OperationsService } from '../src/operations/operations.service';
import { PrismaService } from '../src/prisma/prisma.service';

describe('BOAMP Normalizer & Idempotent Ingestion (Ticket 01)', () => {
  it('normalizes a Travaux notice and infers TRAVAUX_ATTRIBUES', () => {
    const normalized = normalizeBoampRecord({
      idweb: '26-12345',
      nature: 'ATTRIBUTION',
      objet: 'Construction du Pôle Mère-Enfant',
      code_cpv: '45215140-0',
      nomacheteur: 'CHU Dijon Bourgogne',
      code_departement: '21',
      lieu_execution: 'Dijon',
      dateparution: '2026-11-15',
      montant: 18450000,
      donnees: JSON.stringify({ montant: 18450000 }),
    });

    expect(normalized).not.toBeNull();
    expect(normalized?.idweb).toBe('26-12345');
    expect(normalized?.stade).toBe(StadeOperation.TRAVAUX_ATTRIBUES);
    expect(normalized?.montant).toBe(18450000);
    expect(normalized?.cpv).toEqual(['45215140-0']);
  });

  it('ingests MOE 712* notice without amount filter and skips duplicate idweb', async () => {
    const existingIds = new Set<string>();
    const createdOps: Array<Record<string, unknown>> = [];

    const mockPrisma = {
      avisMarche: {
        findUnique: jest.fn(async ({ where }: { where: { idweb: string } }) =>
          existingIds.has(where.idweb) ? { id: 'existing' } : null,
        ),
      },
      operationBTP: {
        create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
          const avisCreate = (data.avis as { create: { idweb: string } }).create;
          existingIds.add(avisCreate.idweb);
          createdOps.push(data);
          return { id: 'op_1', ...data };
        }),
      },
    } as unknown as PrismaService;

    const service = new IngestionService(mockPrisma, {} as BoampClient);

    const rawRecords = [
      {
        idweb: '26-MOE-1',
        nature: 'ATTRIBUTION',
        objet: 'Maîtrise d oeuvre extension lycée',
        code_cpv: '71221000-3',
        nomacheteur: 'Région BFC',
        code_departement: '21',
        dateparution: '2026-10-01',
        montant: 450000,
      },
      {
        idweb: '26-MOE-1',
        nature: 'ATTRIBUTION',
        objet: 'Maîtrise d oeuvre extension lycée',
        code_cpv: '71221000-3',
        nomacheteur: 'Région BFC',
        code_departement: '21',
        dateparution: '2026-10-01',
        montant: 450000,
      },
    ];

    const result = await service.ingestRawRecords(rawRecords);
    expect(result).toEqual({ fetched: 2, created: 1, skipped: 1 });
    expect(createdOps).toHaveLength(1);
    expect(createdOps[0].stade).toBe(StadeOperation.MOE_ATTRIBUE);
    expect(createdOps[0].eligible5m).toBe(false);
  });

  it('extracts rich BOAMP MAPA fields (contact PRM, lieuExecution, delais, duree, urls, numeroConsultation)', () => {
    const normalized = normalizeBoampRecord({
      idweb: '26-1567',
      nature: 'APPEL_OFFRE',
      famille: 'MAPA',
      famille_libelle: 'Marchés <90 k€ (MAPA)',
      type_procedure: 'PROCEDURE_ADAPTE',
      procedure_libelle: 'Procédure Adaptée',
      objet: "Assistance à Maitrise d'Ouvrage pour la maintenance multi-technique",
      descripteur_code: ['433'],
      descripteur_libelle: ["Assistance à maîtrise d'ouvrage"],
      nomacheteur: 'Bordeaux Métropole',
      code_departement: ['33'],
      code_departement_prestation: null,
      dateparution: '2026-01-07',
      datefindiffusion: '2026-01-30',
      datelimitereponse: '2026-01-30T12:00:00+00:00',
      url_avis: 'https://www.boamp.fr/pages/avis/?q=idweb:26-1567',
      donnees: JSON.stringify({
        MAPA: {
          organisme: {
            correspondantPRM: {
              civilite: 'MME',
              nom: 'Christine BOST',
              fonc: 'Présidente de Bordeaux Métropole',
            },
            coord: {
              tel: '0556998484',
              mel: 'dacp@bordeaux-metropole.fr',
              url: 'http://www.bordeaux-metropole.fr',
            },
            urlProfilAcheteur: 'https://marchespublics.bordeaux-metropole.fr/',
          },
          initial: {
            description: {
              lieuExecution: {
                voie: { nomvoie: 'Les bâtiments Métropolitains à Mériadeck' },
                cp: '33000',
                ville: 'Bordeaux',
              },
              caracteristiques: {
                principales: 'Périmètre multi-technique Mériadeck',
              },
            },
            duree: { nbMois: '12' },
            renseignements: { idMarche: '2025-CABM-0056' },
          },
        },
      }),
    });

    expect(normalized).not.toBeNull();
    expect(normalized?.numeroConsultation).toBe('2025-CABM-0056');
    expect(normalized?.lieuExecution).toBe('Les bâtiments Métropolitains à Mériadeck, 33000 Bordeaux');
    expect(normalized?.codeDepartement).toBe('33');
    expect(normalized?.famille).toBe('MAPA');
    expect(normalized?.familleLibelle).toBe('Marchés <90 k€ (MAPA)');
    expect(normalized?.procedureLibelle).toBe('Procédure Adaptée');
    expect(normalized?.dureeMois).toBe(12);
    expect(normalized?.urlAvis).toBe('https://www.boamp.fr/pages/avis/?q=idweb:26-1567');
    expect(normalized?.urlProfilAcheteur).toBe('https://marchespublics.bordeaux-metropole.fr/');
    expect(normalized?.contactNom).toBe('MME Christine BOST');
    expect(normalized?.contactFonction).toBe('Présidente de Bordeaux Métropole');
    expect(normalized?.contactEmail).toBe('dacp@bordeaux-metropole.fr');
    expect(normalized?.contactTelephone).toBe('0556998484');
    expect(normalized?.descripteurLibelles).toEqual(["Assistance à maîtrise d'ouvrage"]);
    expect(normalized?.caracteristiques).toBe('Périmètre multi-technique Mériadeck');
    expect(normalized?.dateLimiteReponse?.toISOString()).toBe('2026-01-30T12:00:00.000Z');
  });

  it('chains a related notice to an existing OperationBTP via annonce_lie', async () => {
    const existingAvis = new Map<string, { id: string; operationId: string }>([
      ['26-1567', { id: 'avis_1', operationId: 'op_1' }],
    ]);
    const createdAvis: Array<Record<string, unknown>> = [];
    const updatedOps: Array<Record<string, unknown>> = [];

    const mockPrisma = {
      avisMarche: {
        findUnique: jest.fn(async ({ where }: { where: { idweb: string } }) =>
          existingAvis.has(where.idweb) ? { id: 'existing' } : null,
        ),
        findFirst: jest.fn(async ({ where }: { where: { idweb?: string } }) =>
          where.idweb ? (existingAvis.get(where.idweb) ?? null) : null,
        ),
        create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
          createdAvis.push(data);
          return { id: 'avis_2', ...data };
        }),
      },
      operationBTP: {
        update: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
          updatedOps.push(data);
          return { id: 'op_1', ...data };
        }),
      },
    } as unknown as PrismaService;

    const service = new IngestionService(mockPrisma, {} as BoampClient);
    const result = await service.ingestRawRecords([
      {
        idweb: '26-9999',
        annonce_lie: '26-1567',
        nature: 'ATTRIBUTION',
        objet: "Attribution AMO Mériadeck",
        nomacheteur: 'Bordeaux Métropole',
        dateparution: '2026-03-10',
        montant: 85000,
      },
    ]);

    expect(result).toEqual({ fetched: 1, created: 1, skipped: 0 });
    expect(createdAvis).toHaveLength(1);
    expect(createdAvis[0].operationId).toBe('op_1');
    expect(updatedOps).toHaveLength(1);
    expect(updatedOps[0].montantTotal).toBe(85000);
  });

  it('estimates potential from BOAMP famille when montantTotal is null (Ticket 09)', () => {
    expect(
      estimateOperationPotential({
        montantTotal: null,
        famille: 'JOUE',
        stade: StadeOperation.TRAVAUX_ATTRIBUES,
        cpvCodes: ['45210000-2'],
      }),
    ).toBe('POTENTIEL_5M');

    expect(
      estimateOperationPotential({
        montantTotal: null,
        famille: 'FNS',
        stade: StadeOperation.MOE_ATTRIBUE,
        cpvCodes: ['71220000-6'],
      }),
    ).toBe('TRANCHE_FNS');

    expect(
      estimateOperationPotential({
        montantTotal: 1200000,
        famille: 'JOUE',
        stade: StadeOperation.TRAVAUX_ATTRIBUES,
      }),
    ).toBeNull();
  });

  it('filters OperationsService.list by normalized BOAMP famille (Ticket 09)', async () => {
    const mockPrisma = {
      operationBTP: {
        count: jest.fn(async () => 0),
        findMany: jest.fn(async () => []),
      },
    } as unknown as PrismaService;

    const service = new OperationsService(mockPrisma);
    await service.list({ famille: ' fns ', only5m: false });

    expect(mockPrisma.operationBTP.count).toHaveBeenCalledWith({
      where: {
        famille: 'FNS',
        stade: { not: StadeOperation.CONSULTATION_OUVERTE },
      },
    });
  });
});
