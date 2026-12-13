import { Controller, Get, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { type MessageInput, messageSchema } from '@saranjom/shared';
import { type AuthUser, CurrentUser } from '../../common/auth.js';
import { ApiZod, ZBody } from '../../common/zod.js';
import { MessagingService } from './messaging.service.js';

@ApiTags('chat')
@ApiBearerAuth()
@Controller('bookings/:id/messages')
export class MessagingController {
  constructor(private readonly messaging: MessagingService) {}

  @Get()
  list(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Query('after') after?: string) {
    return this.messaging.list(user, id, Number.parseInt(after ?? '', 10) || 0);
  }

  @Post()
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @ApiZod(messageSchema)
  send(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @ZBody(messageSchema) body: MessageInput) {
    return this.messaging.send(user, id, body);
  }
}
