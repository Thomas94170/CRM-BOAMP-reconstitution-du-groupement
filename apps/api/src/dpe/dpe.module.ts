import { Module } from '@nestjs/common';
import { DpeController } from './dpe.controller';
import { DpeService } from './dpe.service';

@Module({
  controllers: [DpeController],
  providers: [DpeService],
  exports: [DpeService],
})
export class DpeModule {}
