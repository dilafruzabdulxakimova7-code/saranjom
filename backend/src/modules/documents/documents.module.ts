import { Module } from '@nestjs/common';
import { UploadsModule } from '../uploads/uploads.module.js';
import { DocumentsController } from './documents.controller.js';

@Module({ imports: [UploadsModule], controllers: [DocumentsController] })
export class DocumentsModule {}
