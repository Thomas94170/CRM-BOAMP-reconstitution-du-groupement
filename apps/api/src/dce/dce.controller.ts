import {
  Controller,
  Get,
  Inject,
  Param,
  Post,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { UserSession } from '@crm/shared';
import { UploadedFilePayload } from '../coffre-fort/coffre-fort.service';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { DceService, DceStatusResponse } from './dce.service';

@Controller('candidatures/:id/dce')
export class DceController {
  constructor(@Inject(DceService) private readonly dceService: DceService) {}

  @Get()
  async getDce(
    @CurrentUser() user: UserSession,
    @Param('id') candidatureId: string,
  ): Promise<DceStatusResponse> {
    return this.dceService.getDceStatus(user.id, candidatureId);
  }

  @Post('analyser')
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
}
