import { Controller, HttpCode, HttpStatus, Inject, Post, Query } from '@nestjs/common';
import { IngestionService } from './ingestion.service';

@Controller('ingestion')
export class IngestionController {
  constructor(@Inject(IngestionService) private readonly ingestionService: IngestionService) {}

  @Post('boamp/sync')
  @HttpCode(HttpStatus.OK)
  async syncBoamp(@Query('limit') limitRaw?: string) {
    const limit = Math.min(Math.max(Number(limitRaw) || 50, 1), 100);
    return this.ingestionService.syncRecentBoamp(limit);
  }
}
