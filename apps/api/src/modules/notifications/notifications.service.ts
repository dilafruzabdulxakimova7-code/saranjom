import { Injectable, Logger } from '@nestjs/common';
import type { Tx } from '../../common/db.js';
import { PushService } from './push.service.js';
import type { NotificationType } from './texts.js';

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger('Notifications');

  constructor(private readonly push: PushService) {}

  /** Stores notifications inside the caller's transaction; pushes are sent only after commit. */
  async notify(tx: Tx, userIds: (string | null)[], type: NotificationType, data: Record<string, unknown> = {}): Promise<void> {
    const ids = [...new Set(userIds.filter((id): id is string => !!id))];
    if (ids.length === 0) return;
    await tx.query(
      'insert into public.notifications (user_id, type, data) select unnest($1::uuid[]), $2, $3::jsonb',
      [ids, type, JSON.stringify(data)],
    );
    tx.afterCommit(() => {
      this.push.send(ids, type, data).catch((error: Error) => this.logger.warn(`push: ${error.message}`));
    });
  }

  async adminIds(tx: Tx): Promise<string[]> {
    return (await tx.query<{ id: string }>(`select id from public.profiles where role = 'admin' and not is_blocked`)).map((r) => r.id);
  }
}
