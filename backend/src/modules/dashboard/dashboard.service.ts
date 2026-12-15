import { Injectable } from '@nestjs/common';
import type { AuthUser } from '../../common/auth.js';
import { camel, camelAll } from '../../common/case.js';
import { Db } from '../../common/db.js';
import { BOOKING_SELECT, type BookingRow, offersService, present } from '../bookings/booking.queries.js';

const TODAY = `(now() at time zone 'Asia/Tashkent')::date`;

@Injectable()
export class DashboardService {
  constructor(private readonly db: Db) {}

  private async bookings(user: AuthUser, where: string, role: AuthUser['role']) {
    const rows = await this.db.query<BookingRow>(`${BOOKING_SELECT} where ${where}`, [user.id]);
    return rows.map((r) => present(r, { id: user.id, role }));
  }

  async customer(user: AuthUser) {
    const [counts, active, next, favorites] = await Promise.all([
      this.db.one<Record<string, number>>(
        `select count(*) as total,
           count(*) filter (where status in ('pending', 'accepted', 'in_progress')) as active,
           count(*) filter (where status = 'completed') as completed,
           count(*) filter (where status = 'completed' and confirmed_at is null) as "toConfirm",
           coalesce(sum(price_total) filter (where status = 'completed'), 0)::bigint as spent
         from public.bookings where customer_id = $1`,
        [user.id],
      ),
      // Open orders first, then finished ones that still wait for the customer's sign-off.
      this.bookings(
        user,
        `b.customer_id = $1 and (b.status in ('pending', 'accepted', 'in_progress')
           or (b.status = 'completed' and b.confirmed_at is null and b.completed_at > now() - interval '7 days'))
         order by (b.status = 'completed'), b.scheduled_at limit 5`,
        'customer',
      ),
      this.bookings(user, `b.customer_id = $1 and b.status in ('pending', 'accepted') and b.scheduled_at > now() order by b.scheduled_at limit 1`, 'customer'),
      this.db.query<{ slug: string }>(
        `select s.slug from public.favorite_services f join public.services s on s.id = f.service_id
         where f.user_id = $1 and s.is_active order by f.created_at desc limit 6`,
        [user.id],
      ),
    ]);
    const { spent, ...rest } = counts!;
    return { counts: rest, spent, active, next: next[0] ?? null, favorites: favorites.map((f) => f.slug) };
  }

  async cleaner(user: AuthUser) {
    const [profile, counts, today, upcoming] = await Promise.all([
      this.db.one<{ ratingAvg: number; ratingCount: number; isAvailable: boolean }>(
        `select rating_avg as "ratingAvg", rating_count as "ratingCount", is_available as "isAvailable"
         from public.cleaner_profiles where user_id = $1`,
        [user.id],
      ),
      this.db.one<{ offers: number; accepted: number; completed: number; total: number; thisMonth: number }>(
        `select
           (select count(*) from public.bookings b where b.status = 'pending' and b.scheduled_at > now() and b.customer_id <> $1
              and (b.cleaner_id = $1 or (b.cleaner_id is null and b.area_id in (select area_id from public.cleaner_areas where cleaner_id = $1)
                   and ${offersService('$1', 'b.service_id')}))) as offers,
           count(*) filter (where status in ('accepted', 'in_progress')) as accepted,
           count(*) filter (where status = 'completed') as completed,
           coalesce(sum(cleaner_earning) filter (where status = 'completed'), 0)::bigint as total,
           coalesce(sum(cleaner_earning) filter (where status = 'completed'
             and date_trunc('month', completed_at at time zone 'Asia/Tashkent') = date_trunc('month', now() at time zone 'Asia/Tashkent')), 0)::bigint as "thisMonth"
         from public.bookings where cleaner_id = $1`,
        [user.id],
      ),
      this.bookings(
        user,
        `b.cleaner_id = $1 and b.status in ('accepted', 'in_progress', 'completed')
         and (b.scheduled_at at time zone 'Asia/Tashkent')::date = ${TODAY} order by b.scheduled_at`,
        'cleaner',
      ),
      this.bookings(user, `b.cleaner_id = $1 and b.status in ('accepted', 'in_progress') order by b.scheduled_at limit 5`, 'cleaner'),
    ]);
    const { total, thisMonth, ...rest } = counts!;
    return {
      counts: rest,
      earnings: { total, thisMonth },
      rating: { avg: profile?.ratingAvg ?? 0, count: profile?.ratingCount ?? 0 },
      isAvailable: profile?.isAvailable ?? false,
      today,
      upcoming,
    };
  }

  /** Orders created per period. `total` leaves out cancelled orders. */
  private series(unit: 'day' | 'week' | 'month', periods: number) {
    const format = unit === 'month' ? 'YYYY-MM' : 'YYYY-MM-DD';
    return this.db.query(
      `select to_char(d, '${format}') as key, count(b.id) as count,
         coalesce(sum(b.price_total) filter (where b.status <> 'cancelled'), 0)::bigint as total
       from generate_series(
         date_trunc('${unit}', now() at time zone 'Asia/Tashkent') - interval '${periods - 1} ${unit}',
         date_trunc('${unit}', now() at time zone 'Asia/Tashkent'), interval '1 ${unit}') d
       left join public.bookings b on date_trunc('${unit}', b.created_at at time zone 'Asia/Tashkent') = d
       group by d order by d`,
    );
  }

  async admin() {
    const breakdown = (table: 'services' | 'areas', column: 'service_id' | 'area_id') =>
      this.db.query(
        `select t.name_uz, t.name_ru, count(b.id) as count,
           coalesce(sum(b.price_total) filter (where b.status = 'completed'), 0)::bigint as total
         from public.${table} t join public.bookings b on b.${column} = t.id
         group by t.id order by count desc limit 8`,
      );
    const [totals, rating, daily, weekly, monthly, byService, byArea] = await Promise.all([
      this.db.one(
        `select
           (select count(*) from public.profiles where role = 'customer') as customers,
           (select count(*) from public.profiles p join public.cleaner_profiles c on c.user_id = p.id
              where p.role = 'cleaner' and not p.is_blocked and c.is_available) as "activeCleaners",
           (select count(*) from public.cleaner_applications where status = 'pending') as "pendingApplications",
           (select count(*) from public.cleaner_documents where status = 'pending') as "pendingDocuments",
           (select count(*) from public.complaints where status in ('open', 'in_review')) as "openComplaints",
           count(*) filter (where (scheduled_at at time zone 'Asia/Tashkent')::date = ${TODAY} and status <> 'cancelled') as today,
           count(*) filter (where status = 'pending') as pending,
           count(*) filter (where status = 'accepted') as accepted,
           count(*) filter (where status = 'in_progress') as "inProgress",
           count(*) filter (where status = 'completed') as completed,
           count(*) filter (where status = 'cancelled') as cancelled,
           count(*) filter (where status = 'accepted' and scheduled_at < now() - interval '30 minutes') as overdue,
           coalesce(sum(price_total) filter (where status = 'completed'), 0)::bigint as revenue,
           coalesce(sum(price_total - cleaner_earning) filter (where status = 'completed'), 0)::bigint as commission
         from public.bookings`,
      ),
      this.db.one(`select coalesce(round(avg(rating), 2), 0) as avg, count(*) as count from public.reviews where not is_hidden`),
      this.series('day', 14),
      this.series('week', 12),
      this.series('month', 12),
      breakdown('services', 'service_id'),
      breakdown('areas', 'area_id'),
    ]);
    return {
      totals: camel(totals as Record<string, unknown>),
      rating, daily, weekly, monthly,
      byService: camelAll(byService),
      byArea: camelAll(byArea),
    };
  }
}
