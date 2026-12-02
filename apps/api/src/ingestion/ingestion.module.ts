import { Module } from '@nestjs/common';
import { BoampClient } from './boamp.client';
import { IngestionController } from './ingestion.controller';
import { IngestionService } from './ingestion.service';

@Module({
  controllers: [IngestionController],
  providers: [BoampClient, IngestionService],
  exports: [IngestionService],
})
export class IngestionModule {}
