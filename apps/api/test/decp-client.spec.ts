import { DecpClient } from '../src/ingestion/decp.client';

describe('DecpClient (data.economie.gouv.fr)', () => {
  it('fetches and normalizes DECP v3 BTP records including titulaire_id_1 and titulaire_denominationsociale_1', async () => {
    const fetchSpy = jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({
        results: [
          {
            id: '2026-CHU-042-01',
            acheteur_id: '26210007600013',
            acheteur_nom: 'CHU Dijon Bourgogne',
            codecpv: '45215140-0',
            objet: 'Construction Pôle Mère-Enfant — Lot 01 Gros œuvre',
            montant: 8200000,
            titulaire_id_1: 34991985800214,
            titulaire_denominationsociale_1: 'DEMATHIEU BARD BATIMENT SUD-EST',
          },
        ],
      }),
    } as Response);

    const client = new DecpClient();
    const records = await client.fetchBtpByBuyerSirets(['26210007600013'], 10);

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const calledUrl = String(fetchSpy.mock.calls[0][0]);
    expect(calledUrl).toContain('decp-v3-marches-valides/records');
    expect(calledUrl).toContain('26210007600013');

    expect(records).toHaveLength(1);
    expect(records[0]).toEqual({
      uid: '2026-CHU-042-01-26210007600013',
      acheteurId: '26210007600013',
      acheteurNom: 'CHU Dijon Bourgogne',
      numeroConsultation: '2026-CHU-042-01',
      numeroLot: null,
      objetLot: 'Construction Pôle Mère-Enfant — Lot 01 Gros œuvre',
      montant: 8200000,
      titulaireNom: 'DEMATHIEU BARD BATIMENT SUD-EST',
      titulaireSiret: '34991985800214',
    });

    fetchSpy.mockRestore();
  });
});
