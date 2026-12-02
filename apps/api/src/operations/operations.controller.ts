import { Controller, Get, Inject, Param, Query } from '@nestjs/common';
import { StadeOperation } from '@crm/db';
import { OperationBtpDetail } from '@crm/shared';
import { OperationsService } from './operations.service';

@Controller('operations')
export class OperationsController {
  constructor(@Inject(OperationsService) private readonly operationsService: OperationsService) {}

  @Get()
  list(
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
    @Query('codeDepartement') codeDepartement?: string,
    @Query('stade') stade?: StadeOperation,
    @Query('cpv') cpv?: string,
    @Query('search') search?: string,
    @Query('only5m') only5m?: string,
    @Query('includeUnknownAmount') includeUnknownAmount?: string,
  ) {
    return this.operationsService.list({
      page: page ? Number(page) : 1,
      pageSize: pageSize ? Number(pageSize) : 25,
      codeDepartement,
      stade,
      cpv,
      search,
      only5m: only5m !== 'false',
      includeUnknownAmount: includeUnknownAmount === 'true',
    });
  }

  @Get(':id')
  findOne(@Param('id') id: string): Promise<OperationBtpDetail> {
    return this.operationsService.findOne(id);
  }
}
