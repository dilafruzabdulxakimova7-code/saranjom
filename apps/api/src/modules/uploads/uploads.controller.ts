import { Controller, Param, ParseEnumPipe, ParseUUIDPipe, Post, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { type AuthUser, CurrentUser, Roles } from '../../common/auth.js';
import { MAX_PHOTO_BYTES, UploadsService } from './uploads.service.js';

@ApiTags('uploads')
@ApiBearerAuth()
@Controller('cleaner/jobs/:id/photos')
export class UploadsController {
  constructor(private readonly uploads: UploadsService) {}

  @Roles('cleaner')
  @Post(':kind')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_PHOTO_BYTES, files: 1, fields: 0 } }))
  @ApiConsumes('multipart/form-data')
  @ApiBody({ schema: { type: 'object', properties: { file: { type: 'string', format: 'binary' } } } })
  add(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('kind', new ParseEnumPipe(['before', 'after'])) kind: 'before' | 'after',
    @UploadedFile() file?: Express.Multer.File,
  ) {
    return this.uploads.addPhoto(user, id, kind, file?.buffer);
  }
}
