import { Module } from '@nestjs/common';
import { CoffreFortController } from './coffre-fort.controller';
import { CoffreFortService } from './coffre-fort.service';
import { StorageService } from './storage.service';

@Module({
  controllers: [CoffreFortController],
  providers: [CoffreFortService, StorageService],
  exports: [CoffreFortService, StorageService],
})
export class CoffreFortModule {}
