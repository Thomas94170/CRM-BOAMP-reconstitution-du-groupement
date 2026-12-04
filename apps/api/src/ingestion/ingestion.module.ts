import { Module } from '@nestjs/common';
import { EmbeddingsModule } from '../embeddings/embeddings.module';
import { MatchingModule } from '../matching/matching.module';
import { WatchlistsModule } from '../watchlists/watchlists.module';
import { BoampClient } from './boamp.client';
import { DecpClient } from './decp.client';
import { DecpService } from './decp.service';
import { IngestionController } from './ingestion.controller';
import { IngestionService } from './ingestion.service';

@Module({
  imports: [EmbeddingsModule, MatchingModule, WatchlistsModule],
  controllers: [IngestionController],
  providers: [BoampClient, DecpClient, IngestionService, DecpService],
  exports: [IngestionService, DecpService],
})
export class IngestionModule {}
