import { Module } from '@nestjs/common';
import { FavoritesController } from './favorites.controller.js';
import { ProfilesController } from './profiles.controller.js';

@Module({ controllers: [ProfilesController, FavoritesController] })
export class ProfilesModule {}
