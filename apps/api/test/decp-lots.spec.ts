import { DecpService } from '../src/ingestion/decp.service';
import { OperationsService } from '../src/operations/operations.service';
import { PrismaService } from '../src/prisma/prisma.service';

describe('DECP Matching, Lots & Promotion > 5 M€ (Ticket 02)', () => {
  it('creates Lot records from DECP, sums montantTotal, and promotes eligible5m when sum >= 5 M€', async () => {
    const operations = new Map<string, any>([
      [
        'op_1',
        {
          id: 'op_1',
          objet: 'Construction Pôle Mère-Enfant CHU Dijon',
          nomAcheteur: 'CHU Dijon Bourgogne',
          siretAcheteur: '26210007600013',
          montantTotal: null,
          eligible5m: false,
          avis: [
            {
              id: 'avis_1',
              idweb: '26-10001',
              numeroConsultation: '2026-CHU-042',
              montant: null,
            },
          ],
        },
      ],
    ]);
    const lots: any[] = [];

    const mockPrisma = {
      operationBTP: {
        findFirst: jest.fn(async ({ where }: any) => {
          for (const op of operations.values()) {
            if (where?.siretAcheteur && op.siretAcheteur !== where.siretAcheteur) continue;
            if (
              where?.avis?.some?.numeroConsultation &&
              !op.avis.some((a: any) => a.numeroConsultation === where.avis.some.numeroConsultation)
            ) {
              continue;
            }
            return op;
          }
          return null;
        }),
        update: jest.fn(async ({ where, data }: any) => {
          const op = operations.get(where.id);
          Object.assign(op, data);
          return op;
        }),
      },
      lot: {
        upsert: jest.fn(async ({ where, create, update }: any) => {
          const existing = lots.find((l) => l.decpUid === where.decpUid);
          if (existing) {
            Object.assign(existing, update);
            return existing;
          }
          const created = { id: `lot_${lots.length + 1}`, ...create };
          lots.push(created);
          return created;
        }),
        findMany: jest.fn(async ({ where }: any) => lots.filter((l) => l.operationId === where.operationId)),
      },
    } as unknown as PrismaService;

    const service = new DecpService(mockPrisma);

    const result = await service.ingestDecpRecords([
      {
        uid: 'decp-1',
        acheteurId: '26210007600013',
        acheteurNom: 'CHU Dijon Bourgogne',
        numeroConsultation: '2026-CHU-042',
        numeroLot: '01',
        objetLot: 'Gros oeuvre',
        montant: 3_200_000,
        titulaireNom: 'DEMATHIEU BARD',
        titulaireSiret: '34991985800214',
      },
      {
        uid: 'decp-2',
        acheteurId: '26210007600013',
        acheteurNom: 'CHU Dijon Bourgogne',
        numeroConsultation: '2026-CHU-042',
        numeroLot: '02',
        objetLot: 'CVC Plomberie',
        montant: 2_100_000,
        titulaireNom: 'ENGIE AXIMA',
        titulaireSiret: '12345678900011',
      },
    ]);

    expect(result).toEqual({ processed: 2, matchedLots: 2, promotedOperations: 1 });
    expect(lots).toHaveLength(2);
    expect(operations.get('op_1').montantTotal).toBe(5_300_000);
    expect(operations.get('op_1').eligible5m).toBe(true);
  });

  it('lists operations with lotsCount and filters by eligible5m with optional includeUnknownAmount', async () => {
    const mockRows = [
      {
        id: 'op_5m',
        objet: 'Hôpital > 5M',
        nomAcheteur: 'CHU Dijon',
        siretAcheteur: null,
        codeDepartement: '21',
        lieuExecution: 'Dijon',
        stade: 'TRAVAUX_ATTRIBUES',
        montantTotal: 12_000_000,
        eligible5m: true,
        dateNotification: new Date('2026-11-15'),
        createdAt: new Date('2026-11-15'),
        avis: [{ cpv: ['45215140-0'] }],
        _count: { lots: 3 },
      },
    ];

    const findManyMock = jest.fn(async () => mockRows);
    const mockPrisma = {
      operationBTP: {
        count: jest.fn(async () => 1),
        findMany: findManyMock,
      },
    } as unknown as PrismaService;

    const opsService = new OperationsService(mockPrisma);
    const res = await opsService.list({ only5m: true, includeUnknownAmount: true });

    expect(res.items[0].lotsCount).toBe(3);
    expect(findManyMock).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          AND: [{ OR: [{ eligible5m: true }, { montantTotal: null }] }],
        }),
      }),
    );
  });
});
