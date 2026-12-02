import { Module } from '@nestjs/common';
import { MatchingModule } from '../matching/matching.module';
import { OperationsController } from './operations.controller';
import { OperationsService } from './operations.service';
import { ValidationController } from './validation.controller';

@Module({
  imports: [MatchingModule],
  controllers: [OperationsController, ValidationController],
  providers: [OperationsService],
  exports: [OperationsService],
})
export class OperationsModule {}
