import { Module } from '@nestjs/common';
import { ConversationsController } from './conversations.controller.js';
import { MessagingController } from './messaging.controller.js';
import { MessagingService } from './messaging.service.js';

@Module({ controllers: [MessagingController, ConversationsController], providers: [MessagingService] })
export class MessagingModule {}
