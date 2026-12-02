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

  async fetchBtpNotices(limit = 50, offset = 0): Promise<Array<Record<string, unknown>>> {
    const where = "(code_cpv like '45%' OR code_cpv like '712%' OR code_cpv like '713%')";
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
}
