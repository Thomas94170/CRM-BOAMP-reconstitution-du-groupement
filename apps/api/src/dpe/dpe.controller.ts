import { Controller, Get, HttpCode, HttpStatus, Inject, Param, Post, Query } from '@nestjs/common';
import { CategorieDpe } from './dpe.normalizer';
import { DpeDetailResponse, DpeService } from './dpe.service';

@Controller()
export class DpeController {
  constructor(@Inject(DpeService) private readonly dpeService: DpeService) {}

  @Post('ingestion/dpe-ademe/sync')
  @HttpCode(HttpStatus.OK)
  async sync(
    @Query('departement') departement?: string,
    @Query('etiquettes') etiquettesRaw?: string,
    @Query('categorie') categorieRaw?: string,
    @Query('limit') limitRaw?: string,
  ) {
    const etiquettes = etiquettesRaw
      ? etiquettesRaw.split(',').map((e) => e.trim()).filter(Boolean)
      : undefined;
    const categorie: CategorieDpe | 'ALL' =
      categorieRaw === 'LOGEMENT' || categorieRaw === 'TERTIAIRE' ? categorieRaw : 'ALL';
    const limit = limitRaw ? Number(limitRaw) : undefined;

    return this.dpeService.syncFromAdeme({
      departement,
      etiquettes,
      categorie,
      limit: Number.isFinite(limit) ? limit : undefined,
    });
  }

  @Get('dpe-ademe')
  async findAll(
    @Query('departement') departement?: string,
    @Query('etiquetteDpe') etiquetteDpe?: string,
    @Query('categorie') categorie?: string,
    @Query('typeBatiment') typeBatiment?: string,
    @Query('energie') energie?: string,
    @Query('surfaceMin') surfaceMinRaw?: string,
    @Query('search') search?: string,
    @Query('page') pageRaw?: string,
    @Query('limit') limitRaw?: string,
  ) {
    const surfaceMin = surfaceMinRaw ? Number(surfaceMinRaw) : undefined;
    const page = pageRaw ? Number(pageRaw) : undefined;
    const limit = limitRaw ? Number(limitRaw) : undefined;

    return this.dpeService.findAll({
      departement,
      etiquetteDpe,
      categorie,
      typeBatiment,
      energie,
      surfaceMin: Number.isFinite(surfaceMin) ? surfaceMin : undefined,
      search,
      page: Number.isFinite(page) ? page : undefined,
      limit: Number.isFinite(limit) ? limit : undefined,
    });
  }

  @Get('dpe-ademe/:id')
  async findOne(@Param('id') id: string): Promise<DpeDetailResponse> {
    return this.dpeService.findOne(id);
  }
}
