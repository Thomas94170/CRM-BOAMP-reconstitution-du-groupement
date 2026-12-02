import { StadeOperation } from '@crm/shared';
import { WatchlistsService } from '../src/watchlists/watchlists.service';

describe('WatchlistsService (Ticket 08 — US-4.4)', () => {
  const buildPrismaMock = () => ({
    operationBTP: {
      findUnique: jest.fn(),
      findMany: jest.fn(),
    },
    watchlist: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    alertNotification: {
      upsert: jest.fn(),
      findMany: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      count: jest.fn(),
    },
  });

  it('creates an AlertNotification and dispatches webhook when operation matches watchlist criteria', async () => {
    const prisma = buildPrismaMock();
    prisma.operationBTP.findUnique.mockResolvedValue({
      id: 'op-1',
      objet: 'Construction Pôle Mère-Enfant CHU Dijon',
      nomAcheteur: 'CHU Dijon Bourgogne',
      codeDepartement: '21',
      stade: StadeOperation.TRAVAUX_ATTRIBUES,
      montantTotal: 18450000,
      eligible5m: true,
      avis: [{ cpv: ['45215140-0'] }],
      intervenants: [{ nomSociete: 'DEMATHIEU BARD' }],
    });

    prisma.watchlist.findMany.mockResolvedValue([
      {
        id: 'wl-1',
        nom: 'Bourgogne Santé > 5M€',
        codeDepartements: ['21', '71'],
        cpvPrefixes: ['4521'],
        entreprisesSuivies: [],
        montantMin: 5000000,
        stadesCibles: [],
        webhookUrl: 'https://hooks.slack.com/services/T000/B000/XXX',
        actif: true,
      },
    ]);

    prisma.alertNotification.upsert.mockResolvedValue({
      id: 'al-1',
      watchlistId: 'wl-1',
      operationId: 'op-1',
    });

    const fetchSpy = jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
    } as Response);

    const service = new WatchlistsService(prisma as never);
    const result = await service.evaluateOperation('op-1');

    expect(result.alertsTriggered).toBe(1);
    expect(prisma.alertNotification.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          watchlistId_operationId: {
            watchlistId: 'wl-1',
            operationId: 'op-1',
          },
        },
      }),
    );
    expect(fetchSpy).toHaveBeenCalledWith(
      'https://hooks.slack.com/services/T000/B000/XXX',
      expect.objectContaining({ method: 'POST' }),
    );

    fetchSpy.mockRestore();
  });

  it('skips watchlist when montantTotal is below montantMin and matches tracked company name', async () => {
    const prisma = buildPrismaMock();
    prisma.operationBTP.findUnique.mockResolvedValue({
      id: 'op-2',
      objet: 'Réfection toiture',
      nomAcheteur: 'Ville de Beaune',
      codeDepartement: '21',
      stade: StadeOperation.TRAVAUX_ATTRIBUES,
      montantTotal: 1200000,
      eligible5m: false,
      avis: [{ cpv: ['45261000-4'] }],
      intervenants: [{ nomSociete: 'BOUYGUES BATIMENT CENTRE SUD-EST' }],
    });

    prisma.watchlist.findMany.mockResolvedValue([
      {
        id: 'wl-high',
        nom: 'Seuil 5M€ strict',
        codeDepartements: ['21'],
        cpvPrefixes: [],
        entreprisesSuivies: [],
        montantMin: 5000000,
        stadesCibles: [],
        webhookUrl: null,
        actif: true,
      },
      {
        id: 'wl-company',
        nom: 'Suivi Bouygues',
        codeDepartements: [],
        cpvPrefixes: [],
        entreprisesSuivies: ['BOUYGUES'],
        montantMin: 0,
        stadesCibles: [],
        webhookUrl: null,
        actif: true,
      },
    ]);

    prisma.alertNotification.upsert.mockResolvedValue({ id: 'al-2' });

    const service = new WatchlistsService(prisma as never);
    const result = await service.evaluateOperation('op-2');

    expect(result.alertsTriggered).toBe(1);
    expect(prisma.alertNotification.upsert).toHaveBeenCalledTimes(1);
    expect(prisma.alertNotification.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          watchlistId_operationId: {
            watchlistId: 'wl-company',
            operationId: 'op-2',
          },
        },
      }),
    );
  });

  it('marks an alert as read', async () => {
    const prisma = buildPrismaMock();
    prisma.alertNotification.update.mockResolvedValue({ id: 'al-1', lu: true });

    const service = new WatchlistsService(prisma as never);
    const updated = await service.markAlertRead('al-1');

    expect(updated.lu).toBe(true);
    expect(prisma.alertNotification.update).toHaveBeenCalledWith({
      where: { id: 'al-1' },
      data: { lu: true },
    });
  });
});
