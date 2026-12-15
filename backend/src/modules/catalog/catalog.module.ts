import { Module } from '@nestjs/common';
import { CatalogController } from './catalog.controller.js';
import { SettingsService } from './settings.service.js';

@Module({ controllers: [CatalogController], providers: [SettingsService], exports: [SettingsService] })
export class CatalogModule {}
