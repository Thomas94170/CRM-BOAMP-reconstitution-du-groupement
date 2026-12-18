import { mapEtatDauToStatut, normalizeSitadelRow } from './sitadel.normalizer';
import { SitadelService } from './sitadel.service';

describe('Sitadel normalizer & service', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it('maps ETAT_DAU codes to readable Sitadel statuses', () => {
    expect(mapEtatDauToStatut(1)).toBe('DEPOSE');
    expect(mapEtatDauToStatut(2)).toBe('AUTORISE');
    expect(mapEtatDauToStatut(4)).toBe('COMMENCE');
    expect(mapEtatDauToStatut(5)).toBe('ACHEVE');
    expect(mapEtatDauToStatut(null)).toBe('AUTRE');
  });

  it('normalizes a DiDo Sitadel row and skips rows without NUM_DAU', () => {
    expect(normalizeSitadelRow({ DEP_CODE: '75' }, 'NON_RESIDENTIEL')).toBeNull();

    const normalized = normalizeSitadelRow(
      {
        NUM_DAU: '07510125V0001',
        TYPE_DAU: 'PC',
        ETAT_DAU: 2,
        DEP_CODE: '75',
        DEP_LIBELLE: 'Paris',
        COMM: '75056',
        ADR_NUM_TER: '12',
        ADR_LIBVOIE_TER: 'RUE DE RIVOLI',
        ADR_LOCALITE_TER: 'PARIS',
        ADR_CODPOST_TER: '75001',
        SIREN_DEM: '552081317',
        DENOM_DEM: 'SCI EXEMPLE',
        SURF_LOC_CREEE: 1250,
        SURF_HAB_CREEE: 0,
        NB_LGT_TOT_CREES: 0,
        DR_DEPOT: '2025-02-01',
        DATE_REELLE_AUTORISATION: '2025-05-10',
        AN_DEPOT: 2025,
      },
      'NON_RESIDENTIEL',
    );

    expect(normalized).toMatchObject({
      numDau: '07510125V0001',
      typeDau: 'PC',
      statut: 'AUTORISE',
      natureProjet: 'NON_RESIDENTIEL',
      surfaceCreee: 1250,
      codeDepartement: '75',
      adresse: '12 RUE DE RIVOLI',
      sirenDemandeur: '552081317',
      denominationDemandeur: 'SCI EXEMPLE',
    });
  });

  it('syncs idempotently from DiDo without touching OperationBTP', async () => {
    const store = new Map<string, Record<string, unknown>>();
    const prismaMock = {
      permisSitadel: {
        findUnique: jest.fn(async ({ where }: { where: { numDau: string } }) => {
          const item = store.get(where.numDau);
          return item ? { id: item.id } : null;
        }),
        create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
          const id = `permis-${store.size + 1}`;
          store.set(String(data.numDau), { id, ...data });
          return { id, ...data };
        }),
        update: jest.fn(async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
          return { id: where.id, ...data };
        }),
      },
    };

    global.fetch = jest.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/datasets/')) {
        return {
          ok: true,
          json: async () => ({
            datafiles: [{ millesimes: [{ millesime: '2026-11' }] }],
          }),
        } as Response;
      }
      if (url.includes('f8f0700f-806c-40a7-83b1-f21cf507e7c4')) {
        return {
          ok: true,
          json: async () => ({
            data: [
              {
                NUM_DAU: '07510125V0001',
                TYPE_DAU: 'PC',
                ETAT_DAU: 2,
                DEP_CODE: '75',
                SURF_LOC_CREEE: 800,
                AN_DEPOT: 2025,
              },
            ],
          }),
        } as Response;
      }
      return {
        ok: true,
        json: async () => ({ data: [] }),
      } as Response;
    }) as unknown as typeof fetch;

    const service = new SitadelService(prismaMock as never);
    const first = await service.syncFromDiDo({ departement: '75', limit: 10 });
    expect(first).toEqual({
      millesime: '2026-11',
      fetched: 1,
      created: 1,
      updated: 0,
      skipped: 0,
    });

    const second = await service.syncFromDiDo({ departement: '75', limit: 10 });
    expect(second).toEqual({
      millesime: '2026-11',
      fetched: 1,
      created: 0,
      updated: 1,
      skipped: 0,
    });
  });
});
