import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { ENV, type Env } from '../../config/env.js';
import type { AuthUser } from '../../common/auth.js';
import { Db } from '../../common/db.js';
import { AppError, badRequest, conflict, notFound } from '../../common/errors.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { sign, verifySignature, type WebhookEvent, webhookSchema } from './payment.provider.js';

const PROVIDER = 'test_card';

/**
 * Only a clearly labelled test provider exists. A real one (Payme, Click) must implement the same
 * flow: a signed webhook, de-duplicated by event id, with the amount checked against our record.
 */
@Injectable()
export class PaymentsService {
  constructor(
    @Inject(ENV) private readonly env: Env,
    private readonly db: Db,
    private readonly notifications: NotificationsService,
  ) {}

  private assertEnabled(): void {
    if (!this.env.PAYMENTS_TEST_MODE) throw notFound();
  }

  /** Returns the pending payment for a booking, creating one again after a failed attempt. */
  async checkout(user: AuthUser, bookingId: string) {
    this.assertEnabled();
    return this.db.tx(async (tx) => {
      const booking = await tx.one<{ price_total: number; status: string; payment_method: string }>(
        'select price_total, status, payment_method from public.bookings where id = $1 and customer_id = $2 for update',
        [bookingId, user.id],
      );
      if (!booking) throw notFound();
      if (booking.status === 'cancelled' || booking.payment_method !== PROVIDER) throw conflict('invalid_state');
      const paid = await tx.one(`select 1 from public.payments where booking_id = $1 and status = 'paid'`, [bookingId]);
      if (paid) throw conflict('already_paid');

      const pending = await tx.one<{ id: string }>(`select id from public.payments where booking_id = $1 and provider = $2 and status = 'pending'`, [bookingId, PROVIDER]);
      const payment =
        pending ??
        (await tx.one<{ id: string }>('insert into public.payments (booking_id, provider, amount) values ($1, $2, $3) returning id', [bookingId, PROVIDER, booking.price_total]));
      return { paymentId: payment!.id, amount: booking.price_total, testMode: true };
    });
  }

  /** Test mode: the customer plays the bank. The event goes through the real webhook handler. */
  async simulate(user: AuthUser, paymentId: string, outcome: 'paid' | 'failed') {
    this.assertEnabled();
    const payment = await this.db.one<{ amount: number }>(
      `select p.amount from public.payments p join public.bookings b on b.id = p.booking_id
       where p.id = $1 and b.customer_id = $2 and p.provider = $3`,
      [paymentId, user.id, PROVIDER],
    );
    if (!payment) throw notFound();
    const body = JSON.stringify({ eventId: `test_${randomUUID()}`, paymentId, status: outcome, amount: payment.amount });
    return this.handleWebhook(PROVIDER, Buffer.from(body), sign(body, this.env.PAYMENTS_WEBHOOK_SECRET));
  }

  async handleWebhook(provider: string, raw: Buffer | undefined, signature: string) {
    this.assertEnabled();
    if (provider !== PROVIDER) throw notFound();
    if (!raw || !verifySignature(raw, signature, this.env.PAYMENTS_WEBHOOK_SECRET)) throw new AppError(401, 'bad_signature');
    let event: WebhookEvent;
    try {
      event = webhookSchema.parse(JSON.parse(raw.toString('utf8')));
    } catch {
      throw badRequest('validation');
    }

    return this.db.tx(async (tx) => {
      const payment = await tx.one<{ id: string; booking_id: string; amount: number; status: string }>(
        'select id, booking_id, amount, status from public.payments where id = $1 and provider = $2 for update',
        [event.paymentId, provider],
      );
      if (!payment) throw notFound();
      const fresh = await tx.one(
        `insert into public.payment_events (provider, event_id, payment_id, payload) values ($1, $2, $3, $4)
         on conflict do nothing returning event_id`,
        [provider, event.eventId, payment.id, raw.toString('utf8')],
      );
      // A repeated delivery changes nothing.
      if (!fresh) return { status: payment.status, duplicate: true };
      // Rolls the event record back too, so a corrected delivery is still accepted.
      if (event.amount !== payment.amount) throw badRequest('amount_mismatch');
      if (payment.status !== 'pending') return { status: payment.status, duplicate: false };

      const booking = await tx.one<{ status: string; customer_id: string; number: number }>(
        'select status, customer_id, number from public.bookings where id = $1 for update',
        [payment.booking_id],
      );
      // Money arriving for a cancelled order goes straight back.
      const status = event.status === 'paid' && booking!.status === 'cancelled' ? 'refunded' : event.status;
      await tx.query('update public.payments set status = $2 where id = $1', [payment.id, status]);
      if (status === 'paid') {
        await this.notifications.notify(tx, [booking!.customer_id, ...(await this.notifications.adminIds(tx))], 'payment_paid', {
          bookingId: payment.booking_id,
          number: booking!.number,
        });
      }
      return { status, duplicate: false };
    });
  }
}
