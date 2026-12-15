import { Module } from '@nestjs/common';
import { PhotoUrls } from './photo-urls.service.js';
import { StorageService } from './storage.service.js';
import { UploadsController } from './uploads.controller.js';
import { UploadsService } from './uploads.service.js';

@Module({
  controllers: [UploadsController],
  providers: [UploadsService, StorageService, PhotoUrls],
  exports: [PhotoUrls, StorageService],
})
export class UploadsModule {}
