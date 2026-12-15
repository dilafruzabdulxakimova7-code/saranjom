import { Injectable } from '@nestjs/common';
import type { MessageInput } from '@saranjom/shared';
import { audit } from '../../common/audit.js';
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
  accepted_at: Date | null;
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
    const booking = await this.db.one<Chat>('select number, status, customer_id, cleaner_id, accepted_at, completed_at from public.bookings where id = $1', [bookingId]);
    const isParticipant =
      booking && (user.role === 'admin' || booking.customer_id === user.id || (booking.cleaner_id === user.id && !!booking.accepted_at));
    if (!booking || !isParticipant) throw notFound();
    const recentlyCompleted =
      booking.status === 'completed' && !!booking.completed_at && Date.now() - booking.completed_at.getTime() < OPEN_AFTER_COMPLETION_DAYS * 86_400_000;
    const writable = !!booking.cleaner_id && (booking.status === 'accepted' || booking.status === 'in_progress' || recentlyCompleted);
    return { ...booking, writable };
  }

  async list(user: AuthUser, bookingId: string, after: number) {
    const chat = await this.chat(user, bookingId);
    // A cleaner who took the job over does not inherit the conversation with the one before.
    const since = chat.cleaner_id === user.id ? chat.accepted_at : null;
    // Newest 100 after the cursor, returned oldest first.
    const rows = await this.db.query(
      `select * from (select ${COLUMNS} from public.messages
         where booking_id = $1 and id > $2 and ($3::timestamptz is null or created_at >= $3)
         order by id desc limit 100) m order by id`,
      [bookingId, after, since],
    );
    // Reading someone else's conversation is monitoring: it leaves a trace.
    if (user.role === 'admin' && after === 0 && rows.length > 0 && chat.customer_id !== user.id && chat.cleaner_id !== user.id) {
      await audit(this.db, user.id, 'chat.view', 'booking', bookingId);
    }
    return { writable: chat.writable, items: camelAll(rows) };
  }

  async markRead(user: AuthUser, bookingId: string, lastId: number) {
    await this.chat(user, bookingId);
    await this.db.query(
      `insert into public.message_reads (booking_id, user_id, last_read_id) values ($1, $2, $3)
       on conflict (booking_id, user_id) do update set last_read_id = greatest(message_reads.last_read_id, excluded.last_read_id), updated_at = now()`,
      [bookingId, user.id, lastId],
    );
    // Reading the chat also reads the notices about it.
    await this.db.query(
      `update public.notifications set read_at = now()
       where user_id = $1 and read_at is null and type = 'message' and data->>'bookingId' = $2`,
      [user.id, bookingId],
    );
  }

  async conversations(user: AuthUser) {
    const admin = user.role === 'admin';
    const rows = await this.db.query(
      `select b.id as booking_id, b.number, b.status,
         case when $2 then cu.full_name || ' ↔ ' || coalesce(cl.full_name, '—')
              when b.customer_id = $1 then coalesce(cl.full_name, '—') else cu.full_name end as peer,
         coalesce(m.body, '') as last_body, coalesce(m.created_at, b.accepted_at, b.created_at) as last_at, coalesce(m.id, 0) as last_id,
         case when $2 then 0 else (select count(*) from public.messages x
           where x.booking_id = b.id and x.sender_id <> $1 and x.id > coalesce(r.last_read_id, 0)
             and (b.cleaner_id is distinct from $1 or x.created_at >= b.accepted_at)) end as unread
       from public.bookings b
       join public.profiles cu on cu.id = b.customer_id
       left join public.profiles cl on cl.id = b.cleaner_id
       left join public.message_reads r on r.booking_id = b.id and r.user_id = $1
       left join lateral (select id, body, created_at from public.messages
         where booking_id = b.id and (b.cleaner_id is distinct from $1 or created_at >= b.accepted_at)
         order by id desc limit 1) m on true
       where case when $2 then m.id is not null
                  else (b.customer_id = $1 or (b.cleaner_id = $1 and b.accepted_at is not null))
                       and (m.id is not null or b.status in ('accepted', 'in_progress')) end
       order by coalesce(m.created_at, b.accepted_at, b.created_at) desc limit 100`,
      [user.id, admin],
    );
    return camelAll(rows);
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
