import { Body, Controller, Get, Inject, Param, Patch, Post, Put, Query } from '@nestjs/common';
import { StadeOperation } from '@crm/db';
import { CandidatureDetail, OperationBtpDetail } from '@crm/shared';
import { AgenceResolverService } from '../sirene/agence-resolver.service';
import { AssignAgenceDto } from './dto/assign-agence.dto';
import { UpsertCandidatureDto } from './dto/upsert-candidature.dto';
import { OperationsService } from './operations.service';

@Controller('operations')
export class OperationsController {
  constructor(
    @Inject(OperationsService) private readonly operationsService: OperationsService,
    @Inject(AgenceResolverService)
    private readonly agenceResolverService: AgenceResolverService,
  ) {}

  @Get()
  list(
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
    @Query('codeDepartement') codeDepartement?: string,
    @Query('stade') stade?: StadeOperation,
    @Query('famille') famille?: string,
    @Query('year') year?: string,
    @Query('month') month?: string,
    @Query('cpv') cpv?: string,
    @Query('search') search?: string,
    @Query('only5m') only5m?: string,
    @Query('includeUnknownAmount') includeUnknownAmount?: string,
  ) {
    const parsedYear = year && Number.isInteger(Number(year)) ? Number(year) : undefined;
    const parsedMonth = month && Number.isInteger(Number(month)) ? Number(month) : undefined;

    return this.operationsService.list({
      page: page ? Number(page) : 1,
      pageSize: pageSize ? Number(pageSize) : 25,
      codeDepartement,
      stade,
      famille,
      year: parsedYear,
      month: parsedMonth,
      cpv,
      search,
      only5m: only5m !== 'false',
      includeUnknownAmount: includeUnknownAmount === 'true',
    });
  }

  @Get('open-mapa')
  listOpenMapa(
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
    @Query('metier') metier?: string,
    @Query('codeDepartement') codeDepartement?: string,
    @Query('search') search?: string,
    @Query('includeExpired') includeExpired?: string,
    @Query('onlyMyCandidatures') onlyMyCandidatures?: string,
  ) {
    return this.operationsService.listOpenMapa({
      page: page ? Number(page) : 1,
      pageSize: pageSize ? Number(pageSize) : 25,
      metier,
      codeDepartement,
      search,
      includeExpired: includeExpired === 'true',
      onlyMyCandidatures: onlyMyCandidatures === 'true',
    });
  }

  @Put(':id/candidature')
  upsertCandidature(
    @Param('id') id: string,
    @Body() dto: UpsertCandidatureDto,
  ): Promise<CandidatureDetail> {
    return this.operationsService.upsertCandidature(id, dto);
  }

  @Get(':id')
  findOne(@Param('id') id: string): Promise<OperationBtpDetail> {
    return this.operationsService.findOne(id);
  }

  @Post(':id/resolve-agences')
  resolveAgences(@Param('id') id: string): Promise<{
    operationId: string;
    resolvedCount: number;
    skippedCount: number;
  }> {
    return this.agenceResolverService.resolveOperationAgences(id);
  }

  @Patch('intervenants/:intervenantId/agence')
  assignAgence(
    @Param('intervenantId') intervenantId: string,
    @Body() dto: AssignAgenceDto,
  ): Promise<{
    id: string;
    agenceLocaleId: string | null;
    siret: string | null;
    distanceKm: number | null;
    verrouilleManuel: boolean;
    isSiegeParDefaut: boolean;
  }> {
    return this.agenceResolverService.assignManualAgence(intervenantId, dto.agenceLocaleId);
  }
}
