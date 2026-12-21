import { Module } from '@nestjs/common';
import { EmbeddingsModule } from '../embeddings/embeddings.module';
import { LoiMopMatcherService } from './loi-mop.matcher';
import { MatchingService } from './matching.service';
import { ValidationService } from './validation.service';

@Module({
  imports: [EmbeddingsModule],
  providers: [MatchingService, LoiMopMatcherService, ValidationService],
  exports: [MatchingService, LoiMopMatcherService, ValidationService],
})
export class MatchingModule {}
