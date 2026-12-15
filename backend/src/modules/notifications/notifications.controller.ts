import { Body, Controller, Delete, Get, HttpCode, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { pushSubscriptionSchema } from '@saranjom/shared';
import { z } from 'zod';
import { type AuthUser, CurrentUser } from '../../common/auth.js';
import { camelAll } from '../../common/case.js';
import { Db } from '../../common/db.js';
import { ApiZod, ZBody } from '../../common/zod.js';
import { PushService } from './push.service.js';

const readSchema = z.strictObject({ ids: z.array(z.number().int().positive()).max(100).optional() });

@ApiTags('notifications')
@ApiBearerAuth()
@Controller('notifications')
export class NotificationsController {
  constructor(
    private readonly db: Db,
    private readonly push: PushService,
  ) {}

  @Get()
  async list(@CurrentUser() user: AuthUser) {
    const items = await this.db.query(
      'select id, type, data, read_at, created_at from public.notifications where user_id = $1 order by id desc limit 50',
      [user.id],
    );
    const unread = await this.db.one<{ count: number }>(
      'select count(*) from public.notifications where user_id = $1 and read_at is null',
      [user.id],
    );
    return { items: camelAll(items), unread: unread!.count };
  }

  @Post('read')
  @HttpCode(204)
  @ApiZod(readSchema)
  async read(@CurrentUser() user: AuthUser, @ZBody(readSchema) body: z.infer<typeof readSchema>) {
    await this.db.query(
      'update public.notifications set read_at = now() where user_id = $1 and read_at is null and ($2::bigint[] is null or id = any($2))',
      [user.id, body.ids ?? null],
    );
  }

  @Get('push-key')
  pushKey() {
    return { publicKey: this.push.publicKey };
  }

  @Post('push')
  @HttpCode(204)
  @ApiZod(pushSubscriptionSchema)
  async subscribe(@CurrentUser() user: AuthUser, @ZBody(pushSubscriptionSchema) body: z.infer<typeof pushSubscriptionSchema>) {
    // A browser endpoint belongs to whoever signed in on that device last.
    await this.db.query(
      `insert into public.push_subscriptions (endpoint, user_id, p256dh, auth) values ($1, $2, $3, $4)
       on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth`,
      [body.endpoint, user.id, body.keys.p256dh, body.keys.auth],
    );
  }

  @Delete('push')
  @HttpCode(204)
  async unsubscribe(@CurrentUser() user: AuthUser, @Body('endpoint') endpoint: unknown) {
    await this.db.query('delete from public.push_subscriptions where user_id = $1 and endpoint = $2', [user.id, String(endpoint ?? '')]);
  }
}
