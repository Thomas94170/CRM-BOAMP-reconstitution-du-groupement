import { Module } from '@nestjs/common';
import { SitadelController } from './sitadel.controller';
import { SitadelService } from './sitadel.service';

@Module({
  controllers: [SitadelController],
  providers: [SitadelService],
  exports: [SitadelService],
})
export class SitadelModule {}
