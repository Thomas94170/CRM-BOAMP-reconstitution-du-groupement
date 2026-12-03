import { StadeOperation } from '@crm/db';
import { BoampClient } from '../src/ingestion/boamp.client';
import { normalizeBoampRecord } from '../src/ingestion/boamp.normalizer';
import { IngestionService } from '../src/ingestion/ingestion.service';
import { OperationsService } from '../src/operations/operations.service';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Appels d offres < 90k (Ticket 10) — Normalizer & API Seams', () => {
  it('infers CONSULTATION_OUVERTE and translates MAPA justifications into readable French labels', () => {
    const normalized = normalizeBoampRecord({
      idweb: '26-1761',
      nature: 'APPEL_OFFRE',
      famille: 'MAPA',
      famille_libelle: 'Marchés <90 k€ (MAPA)',
      objet: 'Travaux de plomberie et sanitaires école primaire',
      type_marche: ['TRAVAUX'],
      code_departement: ['33'],
      dateparution: '2026-12-01',
      datelimitereponse: '2026-12-20T12:00:00+00:00',
      donnees: JSON.stringify({
        MAPA: {
          initial: {
            justifications: {
              DC1: '',
              DC2: '',
              attestationObligationsFiscales: '',
              chiffresAffaires: '',
              effectifs: '',
              justificationAutre: 'Attestation décennale obligatoire',
            },
          },
        },
      }),
    });

    expect(normalized).not.toBeNull();
    expect(normalized?.stade).toBe(StadeOperation.CONSULTATION_OUVERTE);
    expect(normalized?.justifications).toEqual([
      'Formulaire DC1',
      'Formulaire DC2',
      'Attestation fiscale',
      "Chiffres d'affaires",
      'Effectifs',
      'Attestation décennale obligatoire',
    ]);
  });

  it('excludes CONSULTATION_OUVERTE by default on main Radar OperationsService.list', async () => {
    const mockPrisma = {
      operationBTP: {
        count: jest.fn(async () => 0),
        findMany: jest.fn(async () => []),
      },
    } as unknown as PrismaService;

    const service = new OperationsService(mockPrisma);
    await service.list({ only5m: false });

    expect(mockPrisma.operationBTP.count).toHaveBeenCalledWith({
      where: {
        stade: { not: StadeOperation.CONSULTATION_OUVERTE },
      },
    });
  });

  it('filters open MAPA consultations by metier and active deadline sorted ascending', async () => {
    const mockPrisma = {
      operationBTP: {
        count: jest.fn(async () => 0),
        findMany: jest.fn(async () => []),
      },
    } as unknown as PrismaService;

    const service = new OperationsService(mockPrisma);
    await service.listOpenMapa({ metier: 'PLOMBERIE_CVC', codeDepartement: '33' });

    const callArg = (mockPrisma.operationBTP.findMany as jest.Mock).mock.calls[0][0];
    expect(callArg.where.famille).toBe('MAPA');
    expect(callArg.where.stade).toBe(StadeOperation.CONSULTATION_OUVERTE);
    expect(callArg.where.codeDepartement).toBe('33');
    expect(callArg.where.dateLimiteReponse.gte).toBeInstanceOf(Date);
    expect(callArg.where.OR.length).toBeGreaterThan(0);
    expect(callArg.orderBy).toEqual([{ dateLimiteReponse: 'asc' }, { createdAt: 'desc' }]);
  });

  it('syncs open MAPA notices via BoampClient.fetchOpenMapaNotices', async () => {
    const mockBoampClient = {
      fetchOpenMapaNotices: jest.fn(async () => [
        {
          idweb: '26-OPEN-1',
          nature: 'APPEL_OFFRE',
          famille: 'MAPA',
          objet: 'Carrelage gymnase municipal',
          type_marche: ['TRAVAUX'],
          nomacheteur: 'Ville de Bordeaux',
          code_departement: ['33'],
          dateparution: '2026-12-01',
          datelimitereponse: '2026-12-30T12:00:00Z',
        },
      ]),
    } as unknown as BoampClient;

    const createdOps: Array<Record<string, unknown>> = [];
    const mockPrisma = {
      avisMarche: {
        findUnique: jest.fn(async () => null),
        findFirst: jest.fn(async () => null),
      },
      operationBTP: {
        create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
          createdOps.push(data);
          return { id: 'op_open_1', avis: [{ id: 'avis_1' }] };
        }),
      },
    } as unknown as PrismaService;

    const service = new IngestionService(mockPrisma, mockBoampClient);
    const res = await service.syncOpenMapa(15);

    expect(mockBoampClient.fetchOpenMapaNotices).toHaveBeenCalledWith(15, 0);
    expect(res).toEqual({ fetched: 1, created: 1, skipped: 0 });
    expect(createdOps[0].stade).toBe(StadeOperation.CONSULTATION_OUVERTE);
  });

  it('builds BOAMP OpenDataSoft query for open MAPA Travaux notices', async () => {
    const fetchSpy = jest.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({ results: [] }),
    } as Response);

    try {
      const client = new BoampClient();
      await client.fetchOpenMapaNotices(20, 5);

      expect(fetchSpy).toHaveBeenCalledTimes(1);
      const calledUrl = new URL(String(fetchSpy.mock.calls[0][0]));
      const whereParam = calledUrl.searchParams.get('where') ?? '';
      expect(whereParam).toContain("nature='APPEL_OFFRE'");
      expect(whereParam).toContain("famille='MAPA'");
      expect(whereParam).toContain("type_marche='TRAVAUX'");
      expect(whereParam).toContain("etat!='ANNULATION'");
      expect(whereParam).toContain('datelimitereponse>=');
      expect(calledUrl.searchParams.get('limit')).toBe('20');
      expect(calledUrl.searchParams.get('offset')).toBe('5');
    } finally {
      fetchSpy.mockRestore();
    }
  });
});
