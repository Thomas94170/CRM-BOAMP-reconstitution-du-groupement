import { Controller, Get, HttpCode, HttpStatus, Inject, Param, Post, Query } from '@nestjs/common';
import { NatureProjetSitadel } from './sitadel.normalizer';
import { SitadelDetailResponse, SitadelService } from './sitadel.service';

@Controller()
export class SitadelController {
  constructor(@Inject(SitadelService) private readonly sitadelService: SitadelService) {}

  @Post('ingestion/sitadel/sync')
  @HttpCode(HttpStatus.OK)
  async sync(
    @Query('departement') departement?: string,
    @Query('anneeMin') anneeMinRaw?: string,
    @Query('limit') limitRaw?: string,
    @Query('nature') natureRaw?: string,
  ) {
    const anneeMin = anneeMinRaw ? Number(anneeMinRaw) : undefined;
    const limit = limitRaw ? Number(limitRaw) : undefined;
    const nature: NatureProjetSitadel | 'ALL' =
      natureRaw === 'LOGEMENT' || natureRaw === 'NON_RESIDENTIEL' ? natureRaw : 'ALL';

    return this.sitadelService.syncFromDiDo({
      departement,
      anneeMin: Number.isFinite(anneeMin) ? anneeMin : undefined,
      limit: Number.isFinite(limit) ? limit : undefined,
      nature,
    });
  }

  @Get('sitadel')
  async findAll(
    @Query('departement') departement?: string,
    @Query('statut') statut?: string,
    @Query('natureProjet') natureProjet?: string,
    @Query('surfaceMin') surfaceMinRaw?: string,
    @Query('onlyWithSiren') onlyWithSirenRaw?: string,
    @Query('search') search?: string,
    @Query('page') pageRaw?: string,
    @Query('limit') limitRaw?: string,
  ) {
    const surfaceMin = surfaceMinRaw ? Number(surfaceMinRaw) : undefined;
    const page = pageRaw ? Number(pageRaw) : undefined;
    const limit = limitRaw ? Number(limitRaw) : undefined;
    const onlyWithSiren = onlyWithSirenRaw === 'true';

    return this.sitadelService.findAll({
      departement,
      statut,
      natureProjet,
      surfaceMin: Number.isFinite(surfaceMin) ? surfaceMin : undefined,
      onlyWithSiren,
      search,
      page: Number.isFinite(page) ? page : undefined,
      limit: Number.isFinite(limit) ? limit : undefined,
    });
  }

  @Get('sitadel/:id')
  async findOne(@Param('id') id: string): Promise<SitadelDetailResponse> {
    return this.sitadelService.findOne(id);
  }
}
