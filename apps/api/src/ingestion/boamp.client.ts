import { Injectable, Logger } from '@nestjs/common';

interface BoampApiResponse {
  results?: Array<Record<string, unknown>>;
}

@Injectable()
export class BoampClient {
  private readonly logger = new Logger(BoampClient.name);
  private readonly baseUrl =
    process.env.BOAMP_API_URL ??
    'https://boamp-datadila.opendatasoft.com/api/explore/v2.1/catalog/datasets/boamp/records';

  private async queryBoamp(
    where: string,
    limit: number,
    offset: number,
  ): Promise<Array<Record<string, unknown>>> {
    const url = new URL(this.baseUrl);
    url.searchParams.set('where', where);
    url.searchParams.set('order_by', 'dateparution DESC');
    url.searchParams.set('limit', String(limit));
    url.searchParams.set('offset', String(offset));

    const response = await fetch(url.toString(), {
      headers: { Accept: 'application/json' },
    });

    if (!response.ok) {
      this.logger.warn(`BOAMP API returned HTTP ${response.status}`);
      throw new Error(`BOAMP API error: HTTP ${response.status}`);
    }

    const data = (await response.json()) as BoampApiResponse;
    return data.results ?? [];
  }

  async fetchBtpNotices(limit = 50, offset = 0): Promise<Array<Record<string, unknown>>> {
    const where =
      "nature='ATTRIBUTION' AND ((type_marche='TRAVAUX' AND (famille='JOUE' OR famille='FNS')) OR search(objet, 'maîtrise d oeuvre') OR search(objet, 'architecture'))";
    return this.queryBoamp(where, limit, offset);
  }

  async fetchOpenMapaNotices(limit = 50, offset = 0): Promise<Array<Record<string, unknown>>> {
    const todayIso = new Date().toISOString().slice(0, 10);
    const where = `nature='APPEL_OFFRE' AND famille='MAPA' AND type_marche='TRAVAUX' AND etat!='ANNULATION' AND datelimitereponse>='${todayIso}'`;
    return this.queryBoamp(where, limit, offset);
  }

  async fetchBtpNoticesForRange(
    fromIso: string,
    toIso: string,
    limit = 100,
    offset = 0,
  ): Promise<Array<Record<string, unknown>>> {
    const where = `nature='ATTRIBUTION' AND dateparution>='${fromIso}' AND dateparution<'${toIso}' AND ((type_marche='TRAVAUX' AND (famille='JOUE' OR famille='FNS')) OR search(objet, 'maîtrise d oeuvre') OR search(objet, 'architecture'))`;
    return this.queryBoamp(where, limit, offset);
  }

  async fetchMoeBackfill(months = 24, limit = 100, offset = 0): Promise<Array<Record<string, unknown>>> {
    const fromDate = new Date();
    fromDate.setMonth(fromDate.getMonth() - months);
    const fromIso = fromDate.toISOString().slice(0, 10);

    const where = `nature='ATTRIBUTION' AND dateparution>='${fromIso}' AND (search(objet, 'maîtrise d oeuvre') OR search(objet, 'architecture') OR search(objet, 'moex') OR search(objet, 'ingénierie'))`;
    return this.queryBoamp(where, limit, offset);
  }

  async fetchUpstreamMoeForBuyer(
    nomAcheteur: string,
    fromDate: Date,
    toDate: Date,
  ): Promise<Array<Record<string, unknown>>> {
    const safeBuyer = nomAcheteur.replace(/'/g, "\\'").trim();
    if (!safeBuyer) return [];

    const fromIso = fromDate.toISOString().slice(0, 10);
    const toIso = toDate.toISOString().slice(0, 10);

    const where = `nature='ATTRIBUTION' AND nomacheteur='${safeBuyer}' AND dateparution>='${fromIso}' AND dateparution<='${toIso}' AND (search(objet, 'maîtrise d oeuvre') OR search(objet, 'architecture') OR search(objet, 'moex') OR search(objet, 'ingénierie'))`;
    return this.queryBoamp(where, 25, 0);
  }
}
