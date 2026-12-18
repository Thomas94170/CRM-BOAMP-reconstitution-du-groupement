import { Body, Controller, Get, Inject, Put, Query } from '@nestjs/common';
import { ProfilActivite } from '@crm/db';
import { UserSession } from '@crm/shared';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { UpsertProfilActiviteDto } from './dto/upsert-profil-activite.dto';
import { OnboardingService } from './onboarding.service';

@Controller()
export class OnboardingController {
  constructor(
    @Inject(OnboardingService) private readonly onboardingService: OnboardingService,
  ) {}

  @Get('onboarding/entreprise-search')
  async searchEntreprises(@Query('q') query = '') {
    return {
      results: await this.onboardingService.searchEntreprises(query),
    };
  }

  @Get('profil-activite')
  async getProfil(@CurrentUser() user: UserSession) {
    return this.onboardingService.getProfil(user.id);
  }

  @Put('profil-activite')
  async upsertProfil(
    @CurrentUser() user: UserSession,
    @Body() dto: UpsertProfilActiviteDto,
  ): Promise<ProfilActivite> {
    return this.onboardingService.upsertProfil(user.id, dto);
  }
}
