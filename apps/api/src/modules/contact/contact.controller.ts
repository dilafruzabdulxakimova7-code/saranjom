import { Controller, HttpCode, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { type ContactMessageInput, contactMessageSchema } from '@saranjom/shared';
import { Public } from '../../common/auth.js';
import { Db } from '../../common/db.js';
import { ApiZod, ZBody } from '../../common/zod.js';

@ApiTags('contact')
@Controller('contact')
export class ContactController {
  constructor(private readonly db: Db) {}

  @Public()
  @Post()
  @HttpCode(204)
  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  @ApiZod(contactMessageSchema)
  async send(@ZBody(contactMessageSchema) body: ContactMessageInput) {
    await this.db.query('insert into public.contact_messages (name, contact, message) values ($1, $2, $3)', [body.name, body.contact, body.message]);
  }
}
