import {
  scoreBoampOperation,
  scoreDpeBien,
  scoreSitadelPermis,
} from './missions.scorer';
import { MissionsService } from './missions.service';

describe('MissionsService & multi-source scorer', () => {
  const profil = {
    corpsEtat: ['CVC_PLOMBERIE', 'ITE_ISOLATION'],
    departements: ['75', '92'],
    budgetMin: 50_000,
    budgetMax: 500_000,
    surfaceMinM2: 300,
    motsCles: ['chaufferie'],
  };

  it('scores BOAMP, Sitadel, and DPE fixtures accurately', () => {
    const boamp = scoreBoampOperation(
      {
        objet: 'Rénovation chaufferie et plomberie groupe scolaire',
        codeDepartement: '75',
        montantTotal: 120_000,
        stade: 'CONSULTATION_OUVERTE',
        descripteurLibelles: ['CVC'],
        dateLimiteReponse: new Date(Date.now() + 86_400_000),
      },
      profil,
    );
    expect(boamp.score).toBeGreaterThanOrEqual(80);
    expect(boamp.reasons).toContain('Département 75');

    const sitadel = scoreSitadelPermis(
      {
        codeDepartement: '92',
        surfaceCreee: 1200,
        natureProjet: 'NON_RESIDENTIEL',
        sirenDemandeur: '552081317',
        nbLogements: 0,
      },
      profil,
    );
    expect(sitadel.score).toBe(100);
    expect(sitadel.reasons).toContain('Promoteur / Entreprise identifiée');

    const dpe = scoreDpeBien(
      {
        codeDepartement: '92',
        etiquetteDpe: 'G',
        categorie: 'TERTIAIRE',
        surface: 650,
        energieChauffage: 'Gaz naturel',
      },
      profil,
    );
    expect(dpe.score).toBe(100);
    expect(dpe.reasons).toContain('Passoire G');
  });

  it('aggregates and sorts recommended missions across all 3 sources', async () => {
    const prismaMock = {
      profilActivite: {
        findUnique: jest.fn(async () => ({
          userId: 'user-1',
          onboardingComplete: true,
          watchlistId: 'wl-1',
          ...profil,
        })),
      },
      operationBTP: {
        findMany: jest.fn(async () => [
          {
            id: 'op-1',
            objet: 'Remplacement chaufferie',
            nomAcheteur: 'Ville de Paris',
            codeDepartement: '75',
            lieuExecution: 'Paris',
            montantTotal: 180_000,
            stade: 'CONSULTATION_OUVERTE',
            descripteurLibelles: ['CVC'],
            dateLimiteReponse: new Date(Date.now() + 86_400_000),
            dateNotification: null,
          },
        ]),
      },
      permisSitadel: {
        findMany: jest.fn(async () => [
          {
            id: 'sit-1',
            numDau: '09205025V0001',
            typeDau: 'PC',
            statut: 'AUTORISE',
            natureProjet: 'NON_RESIDENTIEL',
            surfaceCreee: 900,
            nbLogements: 0,
            codeDepartement: '92',
            commune: 'Nanterre',
            sirenDemandeur: '552081317',
            denominationDemandeur: 'SCI NANTERRE',
            dateAutorisation: new Date('2025-04-01'),
            dateDepot: null,
          },
        ]),
      },
      bienDpeAdeme: {
        findMany: jest.fn(async () => [
          {
            id: 'dpe-1',
            numeroDpe: '2692T0001',
            categorie: 'TERTIAIRE',
            etiquetteDpe: 'G',
            typeBatiment: 'tertiaire',
            secteurActivite: 'Bureaux',
            surface: 500,
            energieChauffage: 'Électricité',
            codeDepartement: '92',
            commune: 'Nanterre',
            adresse: '90 Rue Henri Barbusse',
            dateEtablissement: new Date('2026-01-10'),
          },
        ]),
      },
    };

    const watchlistsMock = {
      scanWatchlist: jest.fn(async () => ({ watchlistId: 'wl-1', alertsTriggered: 1 })),
    };

    const service = new MissionsService(prismaMock as never, watchlistsMock as never);
    const res = await service.getRecommendedMissions('user-1', { source: 'ALL', limit: 20 });

    expect(res.onboardingComplete).toBe(true);
    expect(res.counts).toEqual({ BOAMP: 1, SITADEL: 1, DPE: 1 });
    expect(res.missions).toHaveLength(3);
    expect(res.missions[0].score).toBeGreaterThanOrEqual(res.missions[1].score);

    const scanRes = await service.scanAlertsForProfile('user-1');
    expect(scanRes).toEqual({ watchlistId: 'wl-1', alertsTriggered: 1 });
  });
});
