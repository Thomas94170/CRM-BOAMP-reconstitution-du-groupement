import { Controller, Get, HttpCode, HttpStatus, Inject, Post, Query } from '@nestjs/common';
import { UserSession } from '@crm/shared';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { MissionSource, MissionsService } from './missions.service';

@Controller('missions')
export class MissionsController {
  constructor(@Inject(MissionsService) private readonly missionsService: MissionsService) {}

  @Get('recommandees')
  async getRecommended(
    @CurrentUser() user: UserSession,
    @Query('source') sourceRaw?: string,
    @Query('limit') limitRaw?: string,
  ) {
    const source: MissionSource | 'ALL' =
      sourceRaw === 'BOAMP' || sourceRaw === 'SITADEL' || sourceRaw === 'DPE'
        ? sourceRaw
        : 'ALL';
    const limit = limitRaw ? Number(limitRaw) : undefined;

    return this.missionsService.getRecommendedMissions(user.id, {
      source,
      limit: Number.isFinite(limit) ? limit : undefined,
    });
  }

  @Post('recommandees/scan')
  @HttpCode(HttpStatus.OK)
  async scanAlerts(@CurrentUser() user: UserSession) {
    return this.missionsService.scanAlertsForProfile(user.id);
  }
}
