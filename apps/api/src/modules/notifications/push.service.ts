import { Inject, Injectable, Logger } from '@nestjs/common';
import type { Locale } from '@saranjom/shared';
import { sendNotification } from 'web-push';
import { ENV, type Env } from '../../config/env.js';
import { Db } from '../../common/db.js';
import { type NotificationType, PUSH_TEXTS } from './texts.js';

@Injectable()
export class PushService {
  private readonly logger = new Logger('Push');

  constructor(
    @Inject(ENV) private readonly env: Env,
    private readonly db: Db,
  ) {}

  get publicKey(): string | null {
    return this.env.VAPID_PUBLIC_KEY && this.env.VAPID_PRIVATE_KEY ? this.env.VAPID_PUBLIC_KEY : null;
  }

  /** Best effort: the in-app notification is already stored, so failures are only logged. */
  async send(userIds: string[], type: NotificationType, data: object): Promise<void> {
    if (!this.publicKey || userIds.length === 0) return;
    const rows = await this.db.query<{ endpoint: string; p256dh: string; auth: string; locale: Locale }>(
      `select s.endpoint, s.p256dh, s.auth, p.locale from public.push_subscriptions s
       join public.profiles p on p.id = s.user_id where s.user_id = any($1::uuid[])`,
      [userIds],
    );
    await Promise.all(
      rows.map(async (row) => {
        try {
          await sendNotification(
            { endpoint: row.endpoint, keys: { p256dh: row.p256dh, auth: row.auth } },
            JSON.stringify({ title: 'SARANJOM', body: PUSH_TEXTS[row.locale][type], data }),
            { TTL: 3600, vapidDetails: { subject: this.env.VAPID_SUBJECT, publicKey: this.env.VAPID_PUBLIC_KEY!, privateKey: this.env.VAPID_PRIVATE_KEY! } },
          );
        } catch (error) {
          const status = (error as { statusCode?: number }).statusCode;
          if (status === 404 || status === 410) {
            await this.db.query('delete from public.push_subscriptions where endpoint = $1', [row.endpoint]);
          } else {
            this.logger.warn(`push failed with status ${status ?? 'unknown'}`);
          }
        }
      }),
    );
  }
}
