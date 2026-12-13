import { Module } from '@nestjs/common';
import { CleanersController } from './cleaners.controller.js';
import { CleanersService } from './cleaners.service.js';

@Module({ controllers: [CleanersController], providers: [CleanersService] })
export class CleanersModule {}
