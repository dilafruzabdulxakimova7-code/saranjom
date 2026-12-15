import { Module } from '@nestjs/common';
import { CatalogModule } from '../catalog/catalog.module.js';
import { UploadsModule } from '../uploads/uploads.module.js';
import { BookingsController } from './bookings.controller.js';
import { BookingsService } from './bookings.service.js';

@Module({
  imports: [CatalogModule, UploadsModule],
  controllers: [BookingsController],
  providers: [BookingsService],
})
export class BookingsModule {}
