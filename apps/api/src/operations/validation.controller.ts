import { Controller, Get, HttpCode, HttpStatus, Inject, Param, Post } from '@nestjs/common';
import { RapprochementCandidat } from '@crm/db';
import { RapprochementCandidatSummary } from '@crm/shared';
import { ValidationService } from '../matching/validation.service';

@Controller('validation')
export class ValidationController {
  constructor(@Inject(ValidationService) private readonly validationService: ValidationService) {}

  @Get()
  listPending(): Promise<{ items: RapprochementCandidatSummary[]; total: number }> {
    return this.validationService.listPending();
  }

  @Post(':id/merge')
  @HttpCode(HttpStatus.OK)
  merge(@Param('id') id: string): Promise<RapprochementCandidat> {
    return this.validationService.mergeCandidate(id);
  }

  @Post(':id/reject')
  @HttpCode(HttpStatus.OK)
  reject(@Param('id') id: string): Promise<RapprochementCandidat> {
    return this.validationService.rejectCandidate(id);
  }
}
