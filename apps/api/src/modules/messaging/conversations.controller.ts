import { Controller, Get } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { type AuthUser, CurrentUser } from '../../common/auth.js';
import { MessagingService } from './messaging.service.js';

@ApiTags('chat')
@ApiBearerAuth()
@Controller('conversations')
export class ConversationsController {
  constructor(private readonly messaging: MessagingService) {}

  /** The viewer's chats; for an admin, every chat that has messages (monitoring). */
  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.messaging.conversations(user);
  }
}
