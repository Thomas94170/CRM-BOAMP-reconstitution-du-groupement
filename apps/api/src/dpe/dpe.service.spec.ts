import { normalizeAdemeDpeRow } from './dpe.normalizer';
import { DpeService } from './dpe.service';

describe('DpeService & ADEME normalizer', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it('normalizes both Logement and Tertiaire ADEME DPE rows', () => {
    expect(normalizeAdemeDpeRow({ etiquette_dpe: 'F' }, 'LOGEMENT')).toBeNull();

    const logement = normalizeAdemeDpeRow(
      {
        numero_dpe: '2671E0006693J',
        etiquette_dpe: 'f',
        etiquette_ges: 'e',
        type_batiment: 'maison',
        surface_habitable_logement: 120.5,
        annee_construction: 1973,
        type_energie_principale_chauffage: 'Gaz naturel',
        conso_5_usages_par_m2_ep: 375,
        code_departement_ban: '71',
        code_postal_ban: '71410',
        nom_commune_ban: 'Sanvignes-les-Mines',
        adresse_ban: '358 Rue de Toulon',
        date_etablissement_dpe: '2026-01-04',
      },
      'LOGEMENT',
    );

    expect(logement).toMatchObject({
      numeroDpe: '2671E0006693J',
      categorie: 'LOGEMENT',
      etiquetteDpe: 'F',
      etiquetteGes: 'E',
      surface: 120.5,
      codeDepartement: '71',
      energieChauffage: 'Gaz naturel',
    });

    const tertiaire = normalizeAdemeDpeRow(
      {
        numero_dpe: '2692T0076695D',
        etiquette_dpe: 'G',
        secteur_activite: 'autres tertiaires non ERP',
        surface_utile: 486.3,
        code_postal_brut: '92000',
        nom_commune_brut: 'Nanterre',
      },
      'TERTIAIRE',
    );

    expect(tertiaire).toMatchObject({
      numeroDpe: '2692T0076695D',
      categorie: 'TERTIAIRE',
      etiquetteDpe: 'G',
      surface: 486.3,
      codeDepartement: '92',
      secteurActivite: 'autres tertiaires non ERP',
    });
  });

  it('syncs idempotently from ADEME Data Fair API', async () => {
    const store = new Map<string, Record<string, unknown>>();
    const prismaMock = {
      bienDpeAdeme: {
        findUnique: jest.fn(async ({ where }: { where: { numeroDpe: string } }) => {
          const item = store.get(where.numeroDpe);
          return item ? { id: item.id } : null;
        }),
        create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
          const id = `dpe-${store.size + 1}`;
          store.set(String(data.numeroDpe), { id, ...data });
          return { id, ...data };
        }),
        update: jest.fn(async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
          return { id: where.id, ...data };
        }),
      },
    };

    global.fetch = jest.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('j9ol0fwjqckyf49vr29nknbu')) {
        return {
          ok: true,
          json: async () => ({
            results: [
              {
                numero_dpe: '2692T0076695D',
                etiquette_dpe: 'G',
                surface_utile: 650,
                code_departement_ban: '92',
                type_energie_principale_chauffage: 'Électricité',
              },
            ],
          }),
        } as Response;
      }
      return {
        ok: true,
        json: async () => ({ results: [] }),
      } as Response;
    }) as unknown as typeof fetch;

    const service = new DpeService(prismaMock as never);
    const first = await service.syncFromAdeme({ departement: '92', limit: 10 });
    expect(first).toEqual({
      etiquettes: ['E', 'F', 'G'],
      fetched: 1,
      created: 1,
      updated: 0,
      skipped: 0,
    });

    const second = await service.syncFromAdeme({ departement: '92', limit: 10 });
    expect(second).toEqual({
      etiquettes: ['E', 'F', 'G'],
      fetched: 1,
      created: 0,
      updated: 1,
      skipped: 0,
    });
  });
});
