import {
  Body,
  Controller,
  Delete,
  Get,
  Inject,
  Param,
  Patch,
  Post,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ReferenceChantier } from '@crm/db';
import { UserSession } from '@crm/shared';
import type { Response } from 'express';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import {
  CoffreFortService,
  DocumentEntrepriseWithValidity,
  UploadedFilePayload,
} from './coffre-fort.service';
import {
  CreateDocumentDto,
  CreateReferenceChantierDto,
  UpdateDocumentDto,
} from './dto/coffre-fort.dto';

@Controller('coffre-fort')
export class CoffreFortController {
  constructor(
    @Inject(CoffreFortService) private readonly coffreFortService: CoffreFortService,
  ) {}

  @Get('documents')
  async listDocuments(@CurrentUser() user: UserSession) {
    return this.coffreFortService.listDocuments(user.id);
  }

  @Post('documents')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 15 * 1024 * 1024 },
    }),
  )
  async createDocument(
    @CurrentUser() user: UserSession,
    @UploadedFile() file: UploadedFilePayload | undefined,
    @Body() dto: CreateDocumentDto,
  ): Promise<DocumentEntrepriseWithValidity> {
    return this.coffreFortService.createDocument(user.id, file, dto);
  }

  @Patch('documents/:id')
  async updateDocument(
    @CurrentUser() user: UserSession,
    @Param('id') id: string,
    @Body() dto: UpdateDocumentDto,
  ): Promise<DocumentEntrepriseWithValidity> {
    return this.coffreFortService.updateDocument(user.id, id, dto);
  }

  @Get('documents/:id/download')
  async downloadDocument(
    @CurrentUser() user: UserSession,
    @Param('id') id: string,
    @Res() res: Response,
  ) {
    const { document, buffer } = await this.coffreFortService.getDocumentFile(user.id, id);
    res.setHeader('Content-Type', document.mimeType);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${encodeURIComponent(document.nomFichier)}"`,
    );
    res.send(buffer);
  }

  @Delete('documents/:id')
  async deleteDocument(@CurrentUser() user: UserSession, @Param('id') id: string) {
    return this.coffreFortService.deleteDocument(user.id, id);
  }

  @Get('references')
  async listReferences(@CurrentUser() user: UserSession): Promise<ReferenceChantier[]> {
    return this.coffreFortService.listReferences(user.id);
  }

  @Post('references')
  async createReference(
    @CurrentUser() user: UserSession,
    @Body() dto: CreateReferenceChantierDto,
  ): Promise<ReferenceChantier> {
    return this.coffreFortService.createReference(user.id, dto);
  }

  @Delete('references/:id')
  async deleteReference(@CurrentUser() user: UserSession, @Param('id') id: string) {
    return this.coffreFortService.deleteReference(user.id, id);
  }
}
