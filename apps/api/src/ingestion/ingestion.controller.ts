import { Body, Controller, HttpCode, HttpStatus, Inject, Optional, Post, Query } from '@nestjs/common';
import { EmbeddingsService } from '../embeddings/embeddings.service';
import { DecpService } from './decp.service';
import { IngestDecpDto } from './dto/ingest-decp.dto';
import { IngestionService } from './ingestion.service';

@Controller('ingestion')
export class IngestionController {
  constructor(
    @Inject(IngestionService) private readonly ingestionService: IngestionService,
    @Inject(DecpService) private readonly decpService: DecpService,
    @Optional() @Inject(EmbeddingsService) private readonly embeddingsService?: EmbeddingsService,
  ) {}

  @Post('boamp/sync')
  @HttpCode(HttpStatus.OK)
  async syncBoamp(@Query('limit') limitRaw?: string) {
    const limit = Math.min(Math.max(Number(limitRaw) || 50, 1), 100);
    return this.ingestionService.syncRecentBoamp(limit);
  }

  @Post('boamp/sync-open')
  @HttpCode(HttpStatus.OK)
  async syncOpenMapa(@Query('limit') limitRaw?: string) {
    const limit = Math.min(Math.max(Number(limitRaw) || 100, 1), 100);
    return this.ingestionService.syncOpenMapa(limit);
  }

  @Post('boamp/backfill')
  @HttpCode(HttpStatus.OK)
  async backfillBoamp(@Query('months') monthsRaw?: string, @Query('pages') pagesRaw?: string) {
    const months = Math.min(Math.max(Number(monthsRaw) || 24, 1), 36);
    const pages = Math.min(Math.max(Number(pagesRaw) || 3, 1), 10);
    return this.ingestionService.backfillUpstreamMoe(months, pages);
  }

  @Post('boamp/backfill-history')
  @HttpCode(HttpStatus.OK)
  async backfillMonthlyHistory(
    @Query('months') monthsRaw?: string,
    @Query('pagesPerMonth') pagesPerMonthRaw?: string,
  ) {
    const months = Math.min(Math.max(Number(monthsRaw) || 24, 1), 36);
    const pagesPerMonth = Math.min(Math.max(Number(pagesPerMonthRaw) || 5, 1), 10);
    return this.ingestionService.backfillMonthlyHistory(months, pagesPerMonth);
  }

  @Post('boamp/reparse-amounts')
  @HttpCode(HttpStatus.OK)
  async reparseStoredAmounts() {
    return this.ingestionService.reparseStoredAmounts();
  }

  @Post('decp/backfill')
  @HttpCode(HttpStatus.OK)
  async backfillDecp(@Query('limit') limitRaw?: string) {
    const limit = Math.min(Math.max(Number(limitRaw) || 250, 1), 1000);
    return this.decpService.backfillFromOperations(limit);
  }

  @Post('embeddings/backfill')
  @HttpCode(HttpStatus.OK)
  async backfillEmbeddings(@Query('limit') limitRaw?: string) {
    if (!this.embeddingsService) {
      return { scanned: 0, vectorized: 0, skipped: 0 };
    }
    const limit = Math.min(Math.max(Number(limitRaw) || 500, 1), 2000);
    return this.embeddingsService.backfillMissingEmbeddings(limit);
  }

  @Post('decp/ingest')
  @HttpCode(HttpStatus.OK)
  async ingestDecp(@Body() body: IngestDecpDto) {
    return this.decpService.ingestDecpRecords(body.records ?? []);
  }

  @Post('decp/sync')
  @HttpCode(HttpStatus.OK)
  async syncDecp(@Query('siret') siret?: string, @Query('limit') limitRaw?: string) {
    const limit = Math.min(Math.max(Number(limitRaw) || 50, 1), 100);
    const sirets = siret ? [siret] : [];
    return this.decpService.syncForBuyerSirets(sirets, limit);
  }
}
