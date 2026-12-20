import { Module } from '@nestjs/common';
import { CoffreFortModule } from '../coffre-fort/coffre-fort.module';
import { DceController } from './dce.controller';
import { DceService } from './dce.service';

@Module({
  imports: [CoffreFortModule],
  controllers: [DceController],
  providers: [DceService],
  exports: [DceService],
})
export class DceModule {}
