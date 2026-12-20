import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Patch,
  Post,
  Res,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { DossierDce } from '@crm/db';
import { UserSession } from '@crm/shared';
import type { Response } from 'express';
import { UploadedFilePayload } from '../coffre-fort/coffre-fort.service';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { DceService, DceStatusResponse } from './dce.service';
import { DossierVerificationReport } from './dossier-builder';

@Controller('candidatures/:id')
export class DceController {
  constructor(@Inject(DceService) private readonly dceService: DceService) {}

  @Get('dce')
  async getDce(
    @CurrentUser() user: UserSession,
    @Param('id') candidatureId: string,
  ): Promise<DceStatusResponse> {
    return this.dceService.getDceStatus(user.id, candidatureId);
  }

  @Post('dce/analyser')
  @UseInterceptors(
    FilesInterceptor('files', 5, {
      limits: { fileSize: 25 * 1024 * 1024 },
    }),
  )
  async analyzeDce(
    @CurrentUser() user: UserSession,
    @Param('id') candidatureId: string,
    @UploadedFiles() files: UploadedFilePayload[],
  ): Promise<DceStatusResponse> {
    return this.dceService.analyzeDce(user.id, candidatureId, files);
  }

  @Post('dossier/generer')
  @HttpCode(HttpStatus.OK)
  async generateDossier(
    @CurrentUser() user: UserSession,
    @Param('id') candidatureId: string,
  ): Promise<{
    dossier: DossierDce;
    dc1Markdown: string;
    dc2Markdown: string;
    brouillonMemoire: string;
  }> {
    return this.dceService.generateDossier(user.id, candidatureId);
  }

  @Patch('dossier/memoire')
  async updateMemoire(
    @Param('id') candidatureId: string,
    @Body() body: { brouillonMemoire?: string },
  ): Promise<DossierDce> {
    return this.dceService.updateMemoire(candidatureId, body.brouillonMemoire ?? '');
  }

  @Post('dossier/verifier')
  @HttpCode(HttpStatus.OK)
  async verifyDossier(
    @CurrentUser() user: UserSession,
    @Param('id') candidatureId: string,
  ): Promise<DossierVerificationReport> {
    return this.dceService.verifyDossier(user.id, candidatureId);
  }

  @Get('dossier/export-zip')
  async exportZip(
    @CurrentUser() user: UserSession,
    @Param('id') candidatureId: string,
    @Res() res: Response,
  ) {
    const { filename, buffer } = await this.dceService.exportDossierZip(user.id, candidatureId);
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(buffer);
  }
}
