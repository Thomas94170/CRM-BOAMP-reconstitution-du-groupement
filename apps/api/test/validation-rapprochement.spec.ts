import { ValidationService } from '../src/matching/validation.service';
import { MatchingService } from '../src/matching/matching.service';
import { PrismaService } from '../src/prisma/prisma.service';

describe('ValidationService — File de rapprochements (Ticket 05)', () => {
  it('creates EN_ATTENTE_VALIDATION candidate and skips previously rejected pair', async () => {
    const candidates: any[] = [];

    const mockPrisma = {
      rapprochementCandidat: {
        findFirst: jest.fn(async ({ where }: any) => {
          return (
            candidates.find(
              (c) =>
                c.sourceOperationId === where.sourceOperationId &&
                c.targetOperationId === where.targetOperationId,
            ) ?? null
          );
        }),
        create: jest.fn(async ({ data }: any) => {
          const rec = { id: `cand_${candidates.length + 1}`, ...data };
          candidates.push(rec);
          return rec;
        }),
      },
    } as unknown as PrismaService;

    const service = new ValidationService(mockPrisma, {} as MatchingService);

    const created = await service.createCandidateIfNeeded({
      sourceOperationId: 'op_travaux',
      targetOperationId: 'op_moe',
      scoreHybride: 0.66,
      scoreTrgm: 0.52,
      scoreVector: 0.75,
    });
    expect(created).not.toBeNull();
    expect(created?.statut).toBe('EN_ATTENTE_VALIDATION');

    // Simulate rejection
    candidates[0].statut = 'REJETEE';

    const secondAttempt = await service.createCandidateIfNeeded({
      sourceOperationId: 'op_travaux',
      targetOperationId: 'op_moe',
      scoreHybride: 0.66,
      scoreTrgm: 0.52,
      scoreVector: 0.75,
    });
    expect(secondAttempt).toBeNull();
  });

  it('merges sourceOperationId into targetOperationId, moves avis/lots, and marks VALIDEE', async () => {
    const candidate = {
      id: 'cand_1',
      sourceOperationId: 'op_travaux',
      targetOperationId: 'op_moe',
      statut: 'EN_ATTENTE_VALIDATION',
    };

    const avisUpdateMany = jest.fn(async () => ({ count: 1 }));
    const lotUpdateMany = jest.fn(async () => ({ count: 2 }));
    const opUpdate = jest.fn(async () => ({}));
    const opDelete = jest.fn(async () => ({}));
    const candUpdate = jest.fn(async ({ data }: any) => ({ ...candidate, ...data }));
    const extractMock = jest.fn(async () => 3);

    const mockPrisma = {
      rapprochementCandidat: {
        findUnique: jest.fn(async () => candidate),
        update: candUpdate,
      },
      avisMarche: { updateMany: avisUpdateMany },
      lot: { updateMany: lotUpdateMany },
      operationBTP: {
        findUnique: jest.fn(async ({ where }: any) =>
          where.id === 'op_travaux'
            ? { id: 'op_travaux', stade: 'TRAVAUX_ATTRIBUES', montantTotal: 12000000, eligible5m: true }
            : { id: 'op_moe', stade: 'MOE_ATTRIBUE', montantTotal: 500000, eligible5m: false },
        ),
        update: opUpdate,
        delete: opDelete,
      },
    } as unknown as PrismaService;

    const matchingService = { extractIntervenantsForOperation: extractMock } as unknown as MatchingService;
    const service = new ValidationService(mockPrisma, matchingService);

    const res = await service.mergeCandidate('cand_1');
    expect(res.statut).toBe('VALIDEE');
    expect(avisUpdateMany).toHaveBeenCalledWith({
      where: { operationId: 'op_travaux' },
      data: { operationId: 'op_moe' },
    });
    expect(lotUpdateMany).toHaveBeenCalledWith({
      where: { operationId: 'op_travaux' },
      data: { operationId: 'op_moe' },
    });
    expect(opDelete).toHaveBeenCalledWith({ where: { id: 'op_travaux' } });
    expect(extractMock).toHaveBeenCalledWith('op_moe');
  });

  it('preserves manually locked intervenants when extracting late lots', async () => {
    const deleteManyMock = jest.fn(async () => ({ count: 0 }));
    const createManyMock = jest.fn(async () => ({ count: 1 }));

    const mockPrisma = {
      operationBTP: {
        findUnique: jest.fn(async () => ({
          id: 'op_1',
          nomAcheteur: 'CHU Dijon',
          siretAcheteur: null,
          objet: 'Extension',
          avis: [],
          lots: [
            {
              id: 'lot_2',
              intitule: 'Lot 02 CVC',
              titulaireNom: 'DEMATHIEU BARD',
              titulaireSiret: '34991985800214',
            },
          ],
        })),
      },
      intervenant: {
        findMany: jest.fn(async () => [
          {
            id: 'int_locked',
            nomSociete: 'DEMATHIEU BARD',
            siret: '34991985800214',
            verrouilleManuel: true,
          },
        ]),
        deleteMany: deleteManyMock,
        createMany: createManyMock,
      },
    } as unknown as PrismaService;

    const matchingService = new MatchingService(mockPrisma);
    await matchingService.extractIntervenantsForOperation('op_1');

    expect(deleteManyMock).toHaveBeenCalledWith({
      where: { operationId: 'op_1', verrouilleManuel: false },
    });
    const inserted = (createManyMock.mock.calls[0] as any)[0].data;
    expect(inserted.some((i: any) => i.siret === '34991985800214')).toBe(false);
  });
});
