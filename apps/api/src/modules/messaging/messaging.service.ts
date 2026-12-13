import { Injectable } from '@nestjs/common';
import type { MessageInput } from '@saranjom/shared';
import type { AuthUser } from '../../common/auth.js';
import { camel, camelAll } from '../../common/case.js';
import { Db } from '../../common/db.js';
import { conflict, notFound } from '../../common/errors.js';
import { NotificationsService } from '../notifications/notifications.service.js';

const COLUMNS = 'id, sender_id, body, client_message_id, created_at';
const OPEN_AFTER_COMPLETION_DAYS = 7;

interface Chat {
  number: number;
  status: string;
  customer_id: string;
  cleaner_id: string | null;
  completed_at: Date | null;
}

@Injectable()
export class MessagingService {
  constructor(
    private readonly db: Db,
    private readonly notifications: NotificationsService,
  ) {}

  /** Participants: the customer, the cleaner once they accepted, and admins (for support). */
  private async chat(user: AuthUser, bookingId: string): Promise<Chat & { writable: boolean }> {
    const booking = await this.db.one<Chat>('select number, status, customer_id, cleaner_id, completed_at from public.bookings where id = $1', [bookingId]);
    const isParticipant =
      booking && (user.role === 'admin' || booking.customer_id === user.id || (booking.cleaner_id === user.id && booking.status !== 'pending'));
    if (!booking || !isParticipant) throw notFound();
    const recentlyCompleted =
      booking.status === 'completed' && !!booking.completed_at && Date.now() - booking.completed_at.getTime() < OPEN_AFTER_COMPLETION_DAYS * 86_400_000;
    const writable = !!booking.cleaner_id && (booking.status === 'accepted' || booking.status === 'in_progress' || recentlyCompleted);
    return { ...booking, writable };
  }

  async list(user: AuthUser, bookingId: string, after: number) {
    const chat = await this.chat(user, bookingId);
    // Newest 100 after the cursor, returned oldest first.
    const rows = await this.db.query(
      `select * from (select ${COLUMNS} from public.messages where booking_id = $1 and id > $2 order by id desc limit 100) m order by id`,
      [bookingId, after],
    );
    return { writable: chat.writable, items: camelAll(rows) };
  }

  async send(user: AuthUser, bookingId: string, input: MessageInput) {
    const chat = await this.chat(user, bookingId);
    if (!chat.writable) throw conflict('chat_closed');
    return this.db.tx(async (tx) => {
      // A retried send with the same client id returns the stored message.
      const row = await tx.one<Record<string, unknown>>(
        `insert into public.messages (booking_id, sender_id, body, client_message_id) values ($1, $2, $3, $4)
         on conflict (sender_id, client_message_id) do nothing returning ${COLUMNS}`,
        [bookingId, user.id, input.body, input.clientMessageId],
      );
      if (!row) {
        const stored = await tx.one<Record<string, unknown>>(
          `select ${COLUMNS} from public.messages where sender_id = $1 and client_message_id = $2 and booking_id = $3`,
          [user.id, input.clientMessageId, bookingId],
        );
        if (!stored) throw conflict('duplicate');
        return camel(stored);
      }
      const others = [chat.customer_id, chat.cleaner_id].filter((id) => id !== user.id);
      await this.notifications.notify(tx, others, 'message', { bookingId, number: chat.number });
      return camel(row);
    });
  }
}
