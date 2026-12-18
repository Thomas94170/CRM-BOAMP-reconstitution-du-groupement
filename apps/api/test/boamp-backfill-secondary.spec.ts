import { BoampClient } from '../src/ingestion/boamp.client';
import { IngestionService } from '../src/ingestion/ingestion.service';
import { LoiMopMatcherService } from '../src/matching/loi-mop.matcher';
import { PrismaService } from '../src/prisma/prisma.service';

describe('BOAMP Backfill (-24m) & Secondary Upstream Query (Ticket 04b)', () => {
  it('queries secondary BOAMP upstream MOE notices for buyer when local DB has no match', async () => {
    const fetchUpstreamSpy = jest.fn(async () => [
      {
        idweb: '25-MOE-SECONDARY',
        nature: 'ATTRIBUTION',
        objet: "Maîtrise d'œuvre construction gymnase",
        nomacheteur: 'Ville de Dijon',
        dateparution: '2025-06-01',
        type_marche: ['SERVICES'],
      },
    ]);

    const mockBoampClient = {
      fetchUpstreamMoeForBuyer: fetchUpstreamSpy,
      fetchMoeBackfill: jest.fn(async () => []),
    } as unknown as BoampClient;

    const createdAvis: string[] = [];
    const mockPrisma = {
      avisMarche: {
        findUnique: jest.fn(async ({ where }: any) =>
          createdAvis.includes(where.idweb) ? { id: 'existing' } : null,
        ),
        findFirst: jest.fn(async () => null),
        create: jest.fn(async ({ data }: any) => {
          createdAvis.push(data.idweb);
          return { id: `avis_${createdAvis.length}` };
        }),
      },
      operationBTP: {
        create: jest.fn(async ({ data }: any) => {
          createdAvis.push(data.avis.create.idweb);
          return { id: 'op_moe_1', avis: [{ id: 'avis_1' }] };
        }),
        update: jest.fn(async () => ({})),
      },
    } as unknown as PrismaService;

    const findMatchMock = jest
      .fn()
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        operationId: 'op_moe_1',
        avisId: 'avis_1',
        score: 0.85,
        trgmScore: 0.85,
        vectorScore: null,
        decision: 'AUTO_MERGE',
      });

    const mockMatcher = { findBestUpstreamMatch: findMatchMock } as unknown as LoiMopMatcherService;
    const service = new IngestionService(mockPrisma, mockBoampClient, undefined, undefined, undefined, mockMatcher);

    await service.ingestRawRecords([
      {
        idweb: '26-TRAVAUX-1',
        nature: 'ATTRIBUTION',
        objet: 'Travaux construction gymnase',
        nomacheteur: 'Ville de Dijon',
        dateparution: '2026-11-15',
        type_marche: ['TRAVAUX'],
      },
    ]);

    expect(fetchUpstreamSpy).toHaveBeenCalledTimes(1);
    expect(findMatchMock).toHaveBeenCalledTimes(2);
    expect(createdAvis).toContain('25-MOE-SECONDARY');
    expect(createdAvis).toContain('26-TRAVAUX-1');
  });

  it('backfills upstream MOE notices over 24 months via fetchMoeBackfill', async () => {
    const fetchSpy = jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({
        results: [
          {
            idweb: '25-BACKFILL-1',
            nature: 'ATTRIBUTION',
            objet: 'Architecture extension école',
            nomacheteur: 'Mairie de Beaune',
            dateparution: '2025-03-10',
          },
        ],
      }),
    } as Response);

    const client = new BoampClient();
    const results = await client.fetchMoeBackfill(24, 50, 0);

    expect(results).toHaveLength(1);
    const calledUrl = String(fetchSpy.mock.calls[0][0]);
    expect(calledUrl).toContain('dateparution');
    expect(calledUrl).toContain('ATTRIBUTION');

    fetchSpy.mockRestore();
  });

  it('backfills BTP notices month by month without exceeding per-query limits', async () => {
    const fetchRangeSpy = jest.fn(async () => [
      {
        idweb: '26-MONTH-1',
        nature: 'ATTRIBUTION',
        objet: 'Construction groupe scolaire',
        nomacheteur: 'Ville de Lyon',
        dateparution: '2026-10-15',
        type_marche: ['TRAVAUX'],
        famille: 'JOUE',
      },
    ]);

    const mockBoampClient = {
      fetchBtpNoticesForRange: fetchRangeSpy,
    } as unknown as BoampClient;

    const mockPrisma = {
      avisMarche: {
        findUnique: jest.fn(async () => ({ id: 'already-in-db' })),
      },
    } as unknown as PrismaService;

    const service = new IngestionService(mockPrisma, mockBoampClient);
    const result = await service.backfillMonthlyHistory(2, 1);

    expect(result.monthsProcessed).toBe(2);
    expect(fetchRangeSpy).toHaveBeenCalledTimes(2);
    expect(result.fetched).toBe(2);
  });

  it('returns false gracefully when Prisma throws P2002 unique constraint on idweb', async () => {
    const p2002Error = Object.assign(new Error('Unique constraint failed on the fields: (`idweb`)'), {
      code: 'P2002',
    });

    const mockPrisma = {
      avisMarche: {
        findUnique: jest.fn(async () => null),
        findFirst: jest.fn(async () => null),
      },
      operationBTP: {
        create: jest.fn(async () => {
          throw p2002Error;
        }),
      },
    } as unknown as PrismaService;

    const service = new IngestionService(mockPrisma, {} as BoampClient);
    const created = await service.ingestNormalizedNotice(
      {
        idweb: '26-DUP-IDWEB',
        numeroConsultation: null,
        nature: 'ATTRIBUTION',
        objet: 'Travaux voirie',
        cpv: ['45233140-2'],
        descripteurLibelles: [],
        justifications: [],
        nomAcheteur: 'Commune X',
        siretAcheteur: null,
        codeDepartement: '21',
        lieuExecution: 'Dijon',
        datePublication: new Date('2026-12-01'),
        montant: null,
        stade: 'TRAVAUX_ATTRIBUES' as never,
        famille: 'FNS',
        familleLibelle: null,
        typeProcedure: null,
        procedureLibelle: null,
        dateLimiteReponse: null,
        dateFinDiffusion: null,
        dureeMois: null,
        dateDebutPrestation: null,
        urlAvis: null,
        urlProfilAcheteur: null,
        contactNom: null,
        contactFonction: null,
        contactEmail: null,
        contactTelephone: null,
        caracteristiques: null,
        annonceLie: null,
        donneesRaw: {},
      },
      true,
    );

    expect(created).toBe(false);
  });
});
