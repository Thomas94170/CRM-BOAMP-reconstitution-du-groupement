import { Injectable, Logger } from '@nestjs/common';
import { DecpRecordInput } from './decp.service';

interface DecpApiResponse {
  results?: Array<Record<string, unknown>>;
}

@Injectable()
export class DecpClient {
  private readonly logger = new Logger(DecpClient.name);
  private readonly baseUrl =
    process.env.DECP_API_URL ??
    'https://data.economie.gouv.fr/api/explore/v2.1/catalog/datasets/decp-v3-marches-valides/records';

  async fetchBtpByBuyerSirets(sirets: string[], limit = 50): Promise<DecpRecordInput[]> {
    const cleanSirets = Array.from(new Set(sirets.map((s) => s.trim()).filter(Boolean))).slice(0, 20);
    const cpvFilter = "(codecpv like '45%' OR codecpv like '712%' OR codecpv like '713%')";
    const where =
      cleanSirets.length > 0
        ? `${cpvFilter} AND acheteur_id IN (${cleanSirets.map((s) => `'${s}'`).join(',')})`
        : cpvFilter;

    const url = new URL(this.baseUrl);
    url.searchParams.set('where', where);
    url.searchParams.set('order_by', 'datenotification DESC');
    url.searchParams.set('limit', String(limit));

    const response = await fetch(url.toString(), {
      headers: { Accept: 'application/json' },
    });

    if (!response.ok) {
      this.logger.warn(`DECP API returned HTTP ${response.status}`);
      throw new Error(`DECP API error: HTTP ${response.status}`);
    }

    const payload = (await response.json()) as DecpApiResponse;
    return (payload.results ?? []).map((row) => this.mapRow(row)).filter((r): r is DecpRecordInput => r !== null);
  }

  private mapRow(row: Record<string, unknown>): DecpRecordInput | null {
    const id = row.id ? String(row.id).trim() : '';
    const acheteurId = row.acheteur_id ? String(row.acheteur_id).trim() : null;
    if (!id) return null;

    const titulaireNom = row.titulaire_denominationsociale_1
      ? String(row.titulaire_denominationsociale_1).trim()
      : null;
    const titulaireSiret =
      row.titulaire_id_1 !== null && row.titulaire_id_1 !== undefined
        ? String(row.titulaire_id_1).trim()
        : null;

    const montant =
      typeof row.montant === 'number' && Number.isFinite(row.montant) ? row.montant : null;

    return {
      uid: acheteurId ? `${id}-${acheteurId}` : id,
      acheteurId,
      acheteurNom: row.acheteur_nom ? String(row.acheteur_nom).trim() : null,
      numeroConsultation: id,
      numeroLot: null,
      objetLot: row.objet ? String(row.objet).trim() : null,
      montant,
      titulaireNom,
      titulaireSiret,
    };
  }
}
