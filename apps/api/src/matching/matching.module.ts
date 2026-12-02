import { Module } from '@nestjs/common';
import { EmbeddingsModule } from '../embeddings/embeddings.module';
import { LoiMopMatcherService } from './loi-mop.matcher';
import { MatchingService } from './matching.service';

@Module({
  imports: [EmbeddingsModule],
  providers: [MatchingService, LoiMopMatcherService],
  exports: [MatchingService, LoiMopMatcherService],
})
export class MatchingModule {}
