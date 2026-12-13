import { Injectable } from '@nestjs/common';
import {
  type BookingAction,
  type BookingStatus,
  checkSchedule,
  computeQuote,
  type CreateBookingInput,
  nextStatus,
  START_EARLY_MINUTES,
} from '@saranjom/shared';
import { audit } from '../../common/audit.js';
import type { AuthUser } from '../../common/auth.js';
import { camelAll } from '../../common/case.js';
import { Db, type Tx } from '../../common/db.js';
import { badRequest, conflict, forbidden, notFound } from '../../common/errors.js';
import { PAGE_SIZE } from '../../common/zod.js';
import { SettingsService } from '../catalog/settings.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { BOOKING_SELECT, type BookingRow, bookingSelect, offersService, present } from './booking.queries.js';

const MAX_OPEN_BOOKINGS = 10;

export interface AdminBookingFilter {
  status?: BookingStatus;
  q?: string;
  page: number;
  areaId?: string;
  serviceId?: string;
  userId?: string;
  from?: string;
  to?: string;
  sort?: 'created' | 'scheduled';
}

@Injectable()
export class BookingsService {
  constructor(
    private readonly db: Db,
    private readonly settings: SettingsService,
    private readonly notifications: NotificationsService,
  ) {}

  async create(user: AuthUser, input: CreateBookingInput) {
    const existing = await this.findByKey(user.id, input.idempotencyKey);
    if (existing) return this.detail(user, existing);

    const scheduledAt = new Date(input.scheduledAt);
    const rules = await this.settings.bookingRules();
    const problem = checkSchedule(scheduledAt, rules);
    if (problem) throw badRequest(problem);
    const commission = await this.settings.commissionPercent();

    const id = await this.db.tx(async (tx) => {
      const service = await tx.one<Record<string, number> & { id: string; checklist: { uz: string; ru: string }[] }>(
        `select id, base_price as "basePrice", price_per_room as "pricePerRoom", price_per_bathroom as "pricePerBathroom",
                base_minutes as "baseMinutes", minutes_per_room as "minutesPerRoom", minutes_per_bathroom as "minutesPerBathroom", checklist
         from public.services where slug = $1 and is_active`,
        [input.serviceSlug],
      );
      if (!service) throw badRequest('service_unavailable');

      const extras = await tx.query<{ slug: string; nameUz: string; nameRu: string; price: number; minutes: number }>(
        `select slug, name_uz as "nameUz", name_ru as "nameRu", price, minutes from public.service_extras
         where slug = any($1::text[]) and is_active order by sort`,
        [input.extraSlugs],
      );
      if (extras.length !== input.extraSlugs.length) throw badRequest('extra_unavailable');

      const address = await tx.one<{ label: string; street: string; apartment: string | null; notes: string | null; area_id: string; surcharge: number }>(
        `select d.label, d.street, d.apartment, d.notes, d.area_id, a.surcharge
         from public.addresses d join public.areas a on a.id = d.area_id and a.is_active
         where d.id = $1 and d.user_id = $2 and d.deleted_at is null`,
        [input.addressId, user.id],
      );
      if (!address) throw badRequest('address_unavailable');

      const open = await tx.one<{ count: number }>(
        `select count(*) from public.bookings where customer_id = $1 and status in ('pending', 'accepted', 'in_progress')`,
        [user.id],
      );
      if (open!.count >= MAX_OPEN_BOOKINGS) throw conflict('too_many_open');

      const quote = computeQuote({
        service: service as unknown as Parameters<typeof computeQuote>[0]['service'],
        rooms: input.rooms,
        bathrooms: input.bathrooms,
        extras,
        areaSurcharge: address.surcharge,
      });
      if (quote.total !== input.expectedTotal) throw conflict('price_changed', { total: quote.total });

      const { area_id, surcharge: _, ...snapshot } = address;
      const inserted = await tx.one<{ id: string; number: number }>(
        `insert into public.bookings (customer_id, service_id, area_id, address_snapshot, rooms, bathrooms, extras, scheduled_at, ends_at,
           duration_minutes, price_total, price_breakdown, cleaner_earning, payment_method, note, idempotency_key, checklist)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)
         on conflict (customer_id, idempotency_key) do nothing returning id, number`,
        [
          user.id, service.id, area_id, JSON.stringify(snapshot), input.rooms, input.bathrooms,
          JSON.stringify(extras.map(({ minutes: _m, ...e }) => e)), scheduledAt,
          new Date(scheduledAt.getTime() + quote.durationMinutes * 60_000), quote.durationMinutes, quote.total,
          JSON.stringify(quote.lines), Math.round((quote.total * (100 - commission)) / 100), input.paymentMethod, input.note,
          input.idempotencyKey,
          // Copied so later catalog edits do not change what this order promised.
          JSON.stringify(service.checklist.map((task) => ({ ...task, done: false }))),
        ],
      );
      // A concurrent request with the same key won the race.
      if (!inserted) return (await this.findByKey(user.id, input.idempotencyKey, tx))!;

      await this.event(tx, inserted.id, user.id, 'created');
      if (input.paymentMethod !== 'cash') {
        await tx.query('insert into public.payments (booking_id, provider, amount) values ($1, $2, $3)', [inserted.id, input.paymentMethod, quote.total]);
      }
      const data = { bookingId: inserted.id, number: inserted.number };
      await this.notifications.notify(tx, await this.notifications.adminIds(tx), 'booking_new', data);
      const cleaners = await tx.query<{ id: string }>(
        `select c.user_id as id from public.cleaner_profiles c
         join public.cleaner_areas ca on ca.cleaner_id = c.user_id and ca.area_id = $1
         join public.profiles p on p.id = c.user_id and p.role = 'cleaner' and not p.is_blocked
         where c.is_available and c.user_id <> $2 and ${offersService('c.user_id', '$3')} limit 100`,
        [area_id, user.id, service.id],
      );
      await this.notifications.notify(tx, cleaners.map((c) => c.id), 'job_available', data);
      return inserted.id;
    });
    return this.detail(user, id);
  }

  private async findByKey(customerId: string, key: string, db: Pick<Db, 'one'> = this.db): Promise<string | null> {
    const row = await db.one<{ id: string }>('select id from public.bookings where customer_id = $1 and idempotency_key = $2', [customerId, key]);
    return row?.id ?? null;
  }

  async listForCustomer(user: AuthUser, page: number, group?: 'active' | 'completed' | 'cancelled') {
    const statuses = group && { active: ['pending', 'accepted', 'in_progress'], completed: ['completed'], cancelled: ['cancelled'] }[group];
    const rows = await this.db.query<BookingRow>(
      `${bookingSelect('count(*) over() as total_count')} where b.customer_id = $1 and ($4::text[] is null or b.status::text = any($4))
       order by b.scheduled_at desc limit $2 offset $3`,
      [user.id, PAGE_SIZE, (page - 1) * PAGE_SIZE, statuses ?? null],
    );
    return rows.map((r) => present(r, { id: user.id, role: 'customer' }));
  }

  async listForCleaner(user: AuthUser, scope: 'available' | 'mine' | 'history') {
    const where = {
      available: `b.status = 'pending' and b.scheduled_at > now() and b.customer_id <> $1
                  and (b.cleaner_id = $1 or (b.cleaner_id is null and b.area_id in (select area_id from public.cleaner_areas where cleaner_id = $1)
                       and ${offersService('$1', 'b.service_id')}))
                  order by b.cleaner_id nulls last, b.scheduled_at`,
      mine: `b.cleaner_id = $1 and b.status in ('accepted', 'in_progress') order by b.scheduled_at`,
      history: `b.cleaner_id = $1 and b.status in ('completed', 'cancelled') order by b.scheduled_at desc`,
    }[scope];
    // Marks jobs that overlap one the cleaner already holds, so the app can say why they cannot be taken.
    const clash = `exists (select 1 from public.bookings o where o.cleaner_id = $1 and o.id <> b.id and o.status in ('accepted', 'in_progress')
      and tstzrange(o.scheduled_at, o.ends_at) && tstzrange(b.scheduled_at, b.ends_at)) as has_conflict`;
    const select = scope === 'available' ? bookingSelect(clash) : BOOKING_SELECT;
    const rows = await this.db.query<BookingRow>(`${select} where ${where} limit 100`, [user.id]);
    return rows.map((r) => present(r, user));
  }

  async adminList(user: AuthUser, filter: AdminBookingFilter) {
    const rows = await this.db.query<BookingRow>(
      `${bookingSelect('count(*) over() as total_count, cu.full_name as customer_name, cl.full_name as cleaner_name')}
       left join public.profiles cu on cu.id = b.customer_id
       left join public.profiles cl on cl.id = b.cleaner_id
       where ($1::public.booking_status is null or b.status = $1)
         and ($2::text is null or b.number::text = $2 or cu.full_name ilike '%' || $2 || '%')
         and ($3::uuid is null or b.area_id = $3) and ($4::uuid is null or b.service_id = $4)
         and ($5::date is null or (b.scheduled_at at time zone 'Asia/Tashkent')::date >= $5)
         and ($6::date is null or (b.scheduled_at at time zone 'Asia/Tashkent')::date <= $6)
         and ($7::uuid is null or b.customer_id = $7 or b.cleaner_id = $7)
       order by ${filter.sort === 'scheduled' ? 'b.scheduled_at' : 'b.created_at desc'} limit $8 offset $9`,
      [filter.status ?? null, filter.q || null, filter.areaId ?? null, filter.serviceId ?? null, filter.from ?? null, filter.to ?? null,
        filter.userId ?? null, PAGE_SIZE, (filter.page - 1) * PAGE_SIZE],
    );
    return rows.map((r) => present(r, user));
  }

  /** Booking with everything the viewer is allowed to see. Strangers get 404. */
  async detail(user: AuthUser, id: string) {
    const row = await this.db.one<BookingRow>(`${BOOKING_SELECT} where b.id = $1`, [id]);
    if (!row || !(user.role === 'admin' || row.customer_id === user.id || row.cleaner_id === user.id)) throw notFound();

    // Accepted, not merely offered: a status alone would open an offer that was cancelled before acceptance.
    const committed = !!row.accepted_at;
    const insider = user.role === 'admin' || row.customer_id === user.id || committed;
    const [customer, cleaner, events, photos, review] = await Promise.all([
      insider
        ? this.db.one<{ fullName: string; phone: string | null }>('select full_name as "fullName", phone from public.profiles where id = $1', [row.customer_id])
        : null,
      row.cleaner_id && (committed || user.role === 'admin' || row.cleaner_id === user.id)
        ? this.db.one<Record<string, unknown>>(
            `select p.id, p.full_name as "fullName", p.phone, c.rating_avg as "ratingAvg", c.rating_count as "ratingCount"
             from public.profiles p join public.cleaner_profiles c on c.user_id = p.id where p.id = $1`,
            [row.cleaner_id],
          )
        : null,
      this.db.query('select type, note, created_at from public.booking_events where booking_id = $1 order by created_at, id', [id]),
      // Pictures show the inside of a home.
      insider
        ? this.db.query<{ id: string; kind: string; storage_path: string; created_at: Date }>(
            'select id, kind, storage_path, created_at from public.booking_photos where booking_id = $1 order by created_at',
            [id],
          )
        : [],
      this.db.one<{ rating: number; comment: string | null }>('select rating, comment from public.reviews where booking_id = $1', [id]),
    ]);
    return { ...present(row, user), customer, cleaner, events: camelAll(events), photoRows: photos, review };
  }

  async cancel(user: AuthUser, id: string, reason: string | null) {
    await this.db.tx(async (tx) => {
      const booking = await this.lock(tx, id);
      const isAdmin = user.role === 'admin';
      if (!booking || (!isAdmin && booking.customer_id !== user.id)) throw notFound();
      this.assertTransition('cancel', booking.status, isAdmin ? 'admin' : 'customer');

      const rules = await this.settings.bookingRules();
      const late = booking.status === 'accepted' && booking.scheduled_at.getTime() - Date.now() < rules.freeCancelHours * 3_600_000;
      await tx.query(
        `update public.bookings set status = 'cancelled', cancelled_at = now(), cancelled_by = $2, cancel_reason = $3 where id = $1`,
        [id, user.id, reason],
      );
      await tx.query(
        `update public.payments set status = case when status = 'paid' then 'refunded' else 'cancelled' end::public.payment_status
         where booking_id = $1 and status in ('pending', 'paid')`,
        [id],
      );
      await this.event(tx, id, user.id, late ? 'cancelled_late' : 'cancelled', reason);
      if (isAdmin) await audit(tx, user.id, 'booking.cancel', 'booking', id, { reason });
      const targets = [booking.customer_id, booking.cleaner_id, ...(isAdmin ? [] : await this.notifications.adminIds(tx))];
      await this.notifications.notify(tx, targets.filter((t) => t !== user.id), 'booking_cancelled', { bookingId: id, number: booking.number });
    });
    return this.detail(user, id);
  }

  async accept(user: AuthUser, id: string) {
    await this.db.tx(async (tx) => {
      await this.lockSchedule(tx, user.id);
      // One conditional UPDATE: of two cleaners accepting at once, only the first matches.
      // The bookings_no_overlap constraint rejects a time clash with another accepted job.
      const booking = await tx.one<BookingRow>(
        `update public.bookings set status = 'accepted', cleaner_id = $2, accepted_at = now()
         where id = $1 and status = 'pending' and customer_id <> $2 and scheduled_at > now()
           and (cleaner_id = $2 or (cleaner_id is null and area_id in (select area_id from public.cleaner_areas where cleaner_id = $2)
                and ${offersService('$2', 'bookings.service_id')}))
         returning id, number, customer_id`,
        [id, user.id],
      );
      if (!booking) throw conflict('not_available');
      await this.event(tx, id, user.id, 'accepted');
      await this.notifications.notify(tx, [booking.customer_id], 'booking_accepted', { bookingId: id, number: booking.number });
    });
    return this.detail(user, id);
  }

  /** The cleaner declines an offer or gives an accepted job back to the open pool. */
  async release(user: AuthUser, id: string) {
    await this.db.tx(async (tx) => {
      const booking = await this.lock(tx, id);
      if (!booking || booking.cleaner_id !== user.id) throw notFound();
      this.assertTransition('release', booking.status, 'cleaner');
      await tx.query(`update public.bookings set status = 'pending', cleaner_id = null, accepted_at = null where id = $1`, [id]);
      await this.event(tx, id, user.id, 'released');
      const data = { bookingId: id, number: booking.number };
      if (booking.status === 'accepted') await this.notifications.notify(tx, [booking.customer_id], 'booking_released', data);
      await this.notifications.notify(tx, await this.notifications.adminIds(tx), 'booking_released', data);
    });
    return { ok: true };
  }

  async start(user: AuthUser, id: string) {
    return this.advance(user, id, 'start');
  }

  async complete(user: AuthUser, id: string, report: string | null = null) {
    return this.advance(user, id, 'complete', report);
  }

  /** The cleaner ticks tasks off while working; the customer sees the same list. */
  async setTask(user: AuthUser, id: string, index: number, done: boolean) {
    const row = await this.db.one<{ checklist: unknown }>(
      `update public.bookings set checklist = jsonb_set(checklist, array[($3::int)::text, 'done'], to_jsonb($4::boolean))
       where id = $1 and cleaner_id = $2 and status = 'in_progress' and jsonb_array_length(checklist) > $3::int
       returning checklist`,
      [id, user.id, index, done],
    );
    if (!row) throw conflict('invalid_state');
    return row;
  }

  /** The customer accepts the finished work; this closes the order. */
  async confirm(user: AuthUser, id: string) {
    await this.db.tx(async (tx) => {
      const booking = await tx.one<{ status: string; cleaner_id: string; number: number; confirmed_at: Date | null }>(
        'select status, cleaner_id, number, confirmed_at from public.bookings where id = $1 and customer_id = $2 for update',
        [id, user.id],
      );
      if (!booking) throw notFound();
      if (booking.status !== 'completed') throw conflict('invalid_state', { status: booking.status });
      if (booking.confirmed_at) throw conflict('already_confirmed');
      await tx.query('update public.bookings set confirmed_at = now() where id = $1', [id]);
      await this.event(tx, id, user.id, 'confirmed');
      await this.notifications.notify(tx, [booking.cleaner_id], 'booking_confirmed', { bookingId: id, number: booking.number });
    });
    return this.detail(user, id);
  }

  private async advance(user: AuthUser, id: string, action: 'start' | 'complete', report: string | null = null) {
    await this.db.tx(async (tx) => {
      await this.lockSchedule(tx, user.id);
      const booking = await this.lock(tx, id);
      if (!booking || booking.cleaner_id !== user.id) throw notFound();
      const status = this.assertTransition(action, booking.status, 'cleaner');
      if (action === 'start' && booking.scheduled_at.getTime() - Date.now() > START_EARLY_MINUTES * 60_000) {
        throw conflict('too_early');
      }
      const kind = action === 'start' ? 'before' : 'after';
      const photo = await tx.one('select 1 from public.booking_photos where booking_id = $1 and kind = $2 limit 1', [id, kind]);
      if (!photo) throw conflict(`${kind}_photo_required`);

      await tx.query(
        `update public.bookings set status = $2, ${action === 'start' ? 'started_at' : 'completed_at'} = now(),
           completion_report = coalesce($3, completion_report) where id = $1`,
        [id, status, report],
      );
      if (action === 'complete' && booking.payment_method === 'cash') {
        await tx.query(`insert into public.payments (booking_id, provider, amount, status) values ($1, 'cash', $2, 'paid') on conflict do nothing`, [id, booking.price_total]);
      }
      await this.event(tx, id, user.id, action === 'start' ? 'started' : 'completed');
      await this.notifications.notify(tx, [booking.customer_id], action === 'start' ? 'booking_started' : 'booking_completed', { bookingId: id, number: booking.number });
    });
    return this.detail(user, id);
  }

  /** Cleaners in the booking's district, flagged for weekly schedule fit and time clashes. */
  async candidates(id: string) {
    const booking = await this.db.one<{ id: string }>('select id from public.bookings where id = $1', [id]);
    if (!booking) throw notFound();
    return this.db.query(
      `select p.id, p.full_name as "fullName", p.phone, c.rating_avg as "ratingAvg", c.rating_count as "ratingCount",
         c.is_available as "isAvailable",
         ${offersService('c.user_id', 'b.service_id')} as "doesService",
         exists (select 1 from public.cleaner_schedule w where w.cleaner_id = c.user_id
           and w.weekday = extract(dow from b.scheduled_at at time zone 'Asia/Tashkent')
           and w.start_time <= (b.scheduled_at at time zone 'Asia/Tashkent')::time
           and w.end_time >= (b.ends_at at time zone 'Asia/Tashkent')::time) as "inSchedule",
         exists (select 1 from public.bookings o where o.cleaner_id = c.user_id and o.id <> b.id
           and o.status in ('accepted', 'in_progress') and tstzrange(o.scheduled_at, o.ends_at) && tstzrange(b.scheduled_at, b.ends_at)) as "hasConflict"
       from public.bookings b
       join public.cleaner_areas ca on ca.area_id = b.area_id
       join public.cleaner_profiles c on c.user_id = ca.cleaner_id
       join public.profiles p on p.id = c.user_id and p.role = 'cleaner' and not p.is_blocked and p.id <> b.customer_id
       where b.id = $1
       order by c.is_available desc, c.rating_avg desc, p.full_name`,
      [id],
    );
  }

  async assign(admin: AuthUser, id: string, cleanerId: string) {
    await this.db.tx(async (tx) => {
      const booking = await this.lock(tx, id);
      if (!booking) throw notFound();
      const next = this.assertTransition('assign', booking.status, 'admin');
      if (booking.customer_id === cleanerId) throw forbidden();
      if (next === 'in_progress' && booking.cleaner_id === cleanerId) throw conflict('already_assigned');
      const cleaner = await tx.one(
        `select 1 from public.cleaner_profiles c join public.profiles p on p.id = c.user_id
         where c.user_id = $1 and p.role = 'cleaner' and not p.is_blocked`,
        [cleanerId],
      );
      if (!cleaner) throw badRequest('cleaner_unavailable');
      const clash = await tx.one(
        `select 1 from public.bookings o, public.bookings b where b.id = $1 and o.id <> b.id and o.cleaner_id = $2
         and o.status in ('accepted', 'in_progress') and tstzrange(o.scheduled_at, o.ends_at) && tstzrange(b.scheduled_at, b.ends_at)`,
        [id, cleanerId],
      );
      if (clash) throw conflict('schedule_conflict');

      // Work already under way stays under way; otherwise the new cleaner still has to accept.
      await tx.query(
        `update public.bookings set status = $3::public.booking_status, cleaner_id = $2,
           accepted_at = case when $3::public.booking_status = 'in_progress' then now() end where id = $1`,
        [id, cleanerId, next],
      );
      await this.event(tx, id, admin.id, 'assigned');
      await audit(tx, admin.id, 'booking.assign', 'booking', id, { cleanerId, previous: booking.cleaner_id });
      const data = { bookingId: id, number: booking.number };
      await this.notifications.notify(tx, [cleanerId], 'job_offered', data);
      if (booking.status !== 'pending') await this.notifications.notify(tx, [booking.cleaner_id, booking.customer_id], 'booking_released', data);
    });
    return this.detail(admin, id);
  }

  /**
   * One cleaner's accepted jobs change one at a time. Without this, two overlapping updates wait on
   * each other inside the bookings_no_overlap check and Postgres aborts one with a deadlock.
   */
  private lockSchedule(tx: Tx, cleanerId: string) {
    return tx.query('select pg_advisory_xact_lock(hashtextextended($1, 0))', [cleanerId]);
  }

  private lock(tx: Tx, id: string) {
    return tx.one<BookingRow>(
      `select id, number, status, customer_id, cleaner_id, scheduled_at, price_total, payment_method
       from public.bookings where id = $1 for update`,
      [id],
    );
  }

  private assertTransition(action: BookingAction, status: BookingStatus, role: 'customer' | 'cleaner' | 'admin'): BookingStatus {
    const next = nextStatus(action, status, role);
    if (!next) throw conflict('invalid_state', { status });
    return next;
  }

  private async event(tx: Tx, bookingId: string, actorId: string, type: string, note: string | null = null) {
    await tx.query('insert into public.booking_events (booking_id, actor_id, type, note) values ($1, $2, $3, $4)', [bookingId, actorId, type, note]);
  }
}
