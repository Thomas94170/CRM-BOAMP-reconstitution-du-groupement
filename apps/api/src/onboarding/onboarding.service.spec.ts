import { deriveCpvPrefixesFromCorpsEtat, suggestCorpsEtatFromNaf } from './naf-mapping';
import { OnboardingService } from './onboarding.service';

describe('OnboardingService & NAF mapping', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it('maps NAF codes to BTP corps d etat and CPV prefixes', () => {
    expect(suggestCorpsEtatFromNaf('43.22B')).toEqual(['CVC_PLOMBERIE', 'ITE_ISOLATION']);
    expect(suggestCorpsEtatFromNaf('4321A')).toEqual(['ELECTRICITE']);
    expect(suggestCorpsEtatFromNaf('7111Z')).toEqual(['MAITRISE_OEUVRE']);
    expect(deriveCpvPrefixesFromCorpsEtat(['CVC_PLOMBERIE', 'ELECTRICITE'])).toEqual([
      '4533',
      '4531',
    ]);
  });

  it('searches companies via recherche-entreprises.api.gouv.fr and suggests corps d etat', async () => {
    global.fetch = jest.fn(async () => ({
      ok: true,
      json: async () => ({
        results: [
          {
            siren: '552081317',
            nom_complet: 'THERMIQUE EXEMPLE SAS',
            activite_principale: '43.22B',
            siege: {
              siret: '55208131700014',
              adresse: '10 RUE DE LA PAIX 75002 PARIS',
              code_postal: '75002',
              libelle_commune: 'PARIS',
              departement: '75',
              latitude: '48.8686',
              longitude: '2.3314',
            },
          },
        ],
      }),
    })) as unknown as typeof fetch;

    const service = new OnboardingService({} as never);
    const results = await service.searchEntreprises('552081317');

    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({
      siren: '552081317',
      raisonSociale: 'THERMIQUE EXEMPLE SAS',
      codeNaf: '43.22B',
      departement: '75',
      suggestedCorpsEtat: ['CVC_PLOMBERIE', 'ITE_ISOLATION'],
    });
  });

  it('upserts ProfilActivite and syncs the associated Watchlist', async () => {
    const prismaMock = {
      profilActivite: {
        findUnique: jest.fn(async () => null),
        upsert: jest.fn(async ({ create }: { create: Record<string, unknown> }) => ({
          id: 'profil-1',
          ...create,
        })),
      },
      watchlist: {
        create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => ({
          id: 'wl-1',
          ...data,
        })),
        update: jest.fn(),
      },
    };

    const service = new OnboardingService(prismaMock as never);
    const saved = await service.upsertProfil('user-1', {
      siren: '552081317',
      raisonSociale: 'THERMIQUE EXEMPLE SAS',
      codeNaf: '43.22B',
      corpsEtat: ['CVC_PLOMBERIE'],
      departements: ['75', '92'],
      budgetMin: 50000,
      surfaceMinM2: 300,
    });

    expect(prismaMock.watchlist.create).toHaveBeenCalledTimes(1);
    expect(prismaMock.watchlist.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        nom: 'Profil — THERMIQUE EXEMPLE SAS',
        codeDepartements: ['75', '92'],
        cpvPrefixes: ['4533'],
        montantMin: 50000,
        actif: true,
      }),
    });
    expect(saved).toMatchObject({
      userId: 'user-1',
      watchlistId: 'wl-1',
      onboardingComplete: true,
    });
  });
});
