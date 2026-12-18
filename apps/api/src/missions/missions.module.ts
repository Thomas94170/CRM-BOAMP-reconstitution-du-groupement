import { Module } from '@nestjs/common';
import { WatchlistsModule } from '../watchlists/watchlists.module';
import { MissionsController } from './missions.controller';
import { MissionsService } from './missions.service';

@Module({
  imports: [WatchlistsModule],
  controllers: [MissionsController],
  providers: [MissionsService],
  exports: [MissionsService],
})
export class MissionsModule {}
