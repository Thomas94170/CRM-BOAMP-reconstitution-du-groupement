import { Module } from '@nestjs/common';
import { BoampClient } from './boamp.client';
import { DecpService } from './decp.service';
import { IngestionController } from './ingestion.controller';
import { IngestionService } from './ingestion.service';

@Module({
  controllers: [IngestionController],
  providers: [BoampClient, IngestionService, DecpService],
  exports: [IngestionService, DecpService],
})
export class IngestionModule {}
