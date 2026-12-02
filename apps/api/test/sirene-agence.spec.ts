import { haversineKm, GeoService } from '../src/sirene/geo.service';
import { RechercheEntreprisesClient } from '../src/sirene/recherche-entreprises.client';
import { AgenceResolverService } from '../src/sirene/agence-resolver.service';

describe('RechercheEntreprisesClient & GeoService (Ticket 06 — Slice 1)', () => {
  it('computes Haversine distance in km between Dijon and Longvic (~6 km)', () => {
    // Dijon centre (47.322, 5.041) -> Longvic (47.288, 5.063)
    const dist = haversineKm(47.322, 5.041, 47.288, 5.063);
    expect(dist).toBeGreaterThan(2);
    expect(dist).toBeLessThan(10);
  });

  it('resolves SIREN and active establishments from recherche-entreprises.api.gouv.fr with cache', async () => {
    const fetchSpy = jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({
        results: [
          {
            siren: '349919858',
            nom_complet: 'DEMATHIEU BARD CONSTRUCTION',
            activite_principale: '41.20A',
            siege: {
              siret: '34991985800016',
              adresse: '17 RUE VENIZELOS 57950 MONTIGNY-LES-METZ',
              code_postal: '57950',
              libelle_commune: 'MONTIGNY-LES-METZ',
              departement: '57',
              latitude: '49.101',
              longitude: '6.153',
              etat_administratif: 'A',
              est_siege: true,
            },
            matching_etablissements: [
              {
                siret: '34991985800214',
                adresse: 'ZI LONGVIC 21600 LONGVIC',
                code_postal: '21600',
                libelle_commune: 'LONGVIC',
                departement: '21',
                latitude: '47.288',
                longitude: '5.063',
                etat_administratif: 'A',
                est_siege: false,
                liste_enseignes: ['DEMATHIEU BARD BOURGOGNE'],
              },
            ],
          },
        ],
      }),
    } as Response);

    const client = new RechercheEntreprisesClient();
    const first = await client.searchCompany('DEMATHIEU BARD BATIMENT SUD-EST');
    const second = await client.searchCompany('demathieu bard batiment sud-est');

    expect(first).not.toBeNull();
    expect(first?.siren).toBe('349919858');
    expect(first?.etablissements).toHaveLength(2);
    expect(second?.siren).toBe('349919858');
    expect(fetchSpy).toHaveBeenCalledTimes(1); // Cache hit on normalized name

    fetchSpy.mockRestore();
  });
});

describe('AgenceResolverService (Ticket 06 — Slice 2)', () => {
  const buildPrismaMock = () => ({
    operationBTP: {
      findUnique: jest.fn(),
    },
    entreprise: {
      upsert: jest.fn(),
    },
    agenceLocale: {
      upsert: jest.fn(),
      findUnique: jest.fn(),
    },
    intervenant: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
  });

  it('selects active establishment within <= 80 km over distant siege', async () => {
    const prisma = buildPrismaMock();
    prisma.operationBTP.findUnique.mockResolvedValue({
      id: 'op-1',
      codeDepartement: '21',
      lieuExecution: 'Dijon',
      intervenants: [
        {
          id: 'int-1',
          nomSociete: 'DEMATHIEU BARD',
          siret: null,
          verrouilleManuel: false,
        },
      ],
    });
    prisma.entreprise.upsert.mockResolvedValue({
      id: 'ent-1',
      siren: '349919858',
    });
    prisma.agenceLocale.upsert
      .mockResolvedValueOnce({
        id: 'ag-siege',
        siret: '34991985800016',
        codeDepartement: '57',
        latitude: 49.101,
        longitude: 6.153,
        etatAdministratif: 'A',
        estSiege: true,
      })
      .mockResolvedValueOnce({
        id: 'ag-closed',
        siret: '34991985800099',
        codeDepartement: '21',
        latitude: 47.3,
        longitude: 5.05,
        etatAdministratif: 'F',
        estSiege: false,
      })
      .mockResolvedValueOnce({
        id: 'ag-longvic',
        siret: '34991985800214',
        codeDepartement: '21',
        latitude: 47.288,
        longitude: 5.063,
        etatAdministratif: 'A',
        estSiege: false,
      });
    prisma.intervenant.update.mockResolvedValue({
      id: 'int-1',
      agenceLocaleId: 'ag-longvic',
      siret: '34991985800214',
      isSiegeParDefaut: false,
    });

    const client = {
      searchCompany: jest.fn().mockResolvedValue({
        siren: '349919858',
        nomComplet: 'DEMATHIEU BARD CONSTRUCTION',
        naf: '41.20A',
        etablissements: [
          {
            siret: '34991985800016',
            nomCommercial: null,
            adresse: '17 RUE VENIZELOS 57950 MONTIGNY-LES-METZ',
            codePostal: '57950',
            commune: 'MONTIGNY-LES-METZ',
            codeDepartement: '57',
            latitude: 49.101,
            longitude: 6.153,
            etatAdministratif: 'A',
            estSiege: true,
          },
          {
            siret: '34991985800099',
            nomCommercial: 'AGENCE FERMEE',
            adresse: 'DIJON',
            codePostal: '21000',
            commune: 'DIJON',
            codeDepartement: '21',
            latitude: 47.3,
            longitude: 5.05,
            etatAdministratif: 'F',
            estSiege: false,
          },
          {
            siret: '34991985800214',
            nomCommercial: 'DEMATHIEU BARD BOURGOGNE',
            adresse: 'ZI LONGVIC 21600 LONGVIC',
            codePostal: '21600',
            commune: 'LONGVIC',
            codeDepartement: '21',
            latitude: 47.288,
            longitude: 5.063,
            etatAdministratif: 'A',
            estSiege: false,
          },
        ],
      }),
    } as unknown as RechercheEntreprisesClient;

    const geo = {
      resolveLocationCoords: jest.fn().mockResolvedValue({ latitude: 47.322, longitude: 5.041 }),
    } as unknown as GeoService;

    const service = new AgenceResolverService(prisma as never, client, geo);
    const result = await service.resolveOperationAgences('op-1');

    expect(result.resolvedCount).toBe(1);
    expect(prisma.intervenant.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'int-1' },
        data: expect.objectContaining({
          agenceLocaleId: 'ag-longvic',
          siret: '34991985800214',
          isSiegeParDefaut: false,
        }),
      }),
    );
  });

  it('falls back to SIEGE_PAR_DEFAUT when no active agency is in department or <= 80 km', async () => {
    const prisma = buildPrismaMock();
    prisma.operationBTP.findUnique.mockResolvedValue({
      id: 'op-2',
      codeDepartement: '33',
      lieuExecution: 'Bordeaux',
      intervenants: [
        {
          id: 'int-2',
          nomSociete: 'BOUYGUES BATIMENT',
          siret: null,
          verrouilleManuel: false,
        },
      ],
    });
    prisma.entreprise.upsert.mockResolvedValue({ id: 'ent-2', siren: '572015246' });
    prisma.agenceLocale.upsert.mockResolvedValue({
      id: 'ag-siege-2',
      siret: '57201524600011',
      codeDepartement: '78',
      latitude: 48.78,
      longitude: 2.04,
      etatAdministratif: 'A',
      estSiege: true,
    });
    prisma.intervenant.update.mockResolvedValue({
      id: 'int-2',
      agenceLocaleId: 'ag-siege-2',
      isSiegeParDefaut: true,
    });

    const client = {
      searchCompany: jest.fn().mockResolvedValue({
        siren: '572015246',
        nomComplet: 'BOUYGUES CONSTRUCTION',
        naf: '41.20B',
        etablissements: [
          {
            siret: '57201524600011',
            nomCommercial: 'SIEGE CHALLENGER',
            adresse: '1 AVENUE EUGENE FREYSSINET 78280 GUYANCOURT',
            codePostal: '78280',
            commune: 'GUYANCOURT',
            codeDepartement: '78',
            latitude: 48.78,
            longitude: 2.04,
            etatAdministratif: 'A',
            estSiege: true,
          },
        ],
      }),
    } as unknown as RechercheEntreprisesClient;

    const geo = {
      resolveLocationCoords: jest.fn().mockResolvedValue({ latitude: 44.8378, longitude: -0.5792 }),
    } as unknown as GeoService;

    const service = new AgenceResolverService(prisma as never, client, geo);
    await service.resolveOperationAgences('op-2');

    expect(prisma.intervenant.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'int-2' },
        data: expect.objectContaining({
          agenceLocaleId: 'ag-siege-2',
          siret: '57201524600011',
          isSiegeParDefaut: true,
        }),
      }),
    );
  });

  it('locks intervenant when manually assigning an agency', async () => {
    const prisma = buildPrismaMock();
    prisma.intervenant.findUnique.mockResolvedValue({
      id: 'int-3',
      operation: { codeDepartement: '21', lieuExecution: 'Dijon' },
    });
    prisma.agenceLocale.findUnique.mockResolvedValue({
      id: 'ag-manual',
      siret: '34991985800214',
      latitude: 47.288,
      longitude: 5.063,
    });
    prisma.intervenant.update.mockResolvedValue({
      id: 'int-3',
      agenceLocaleId: 'ag-manual',
      verrouilleManuel: true,
      isSiegeParDefaut: false,
    });

    const client = {} as RechercheEntreprisesClient;
    const geo = {
      resolveLocationCoords: jest.fn().mockResolvedValue({ latitude: 47.322, longitude: 5.041 }),
    } as unknown as GeoService;

    const service = new AgenceResolverService(prisma as never, client, geo);
    await service.assignManualAgence('int-3', 'ag-manual');

    expect(prisma.intervenant.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'int-3' },
        data: expect.objectContaining({
          agenceLocaleId: 'ag-manual',
          siret: '34991985800214',
          verrouilleManuel: true,
          isSiegeParDefaut: false,
        }),
      }),
    );
  });
});
