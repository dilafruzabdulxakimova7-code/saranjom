import { Injectable } from '@nestjs/common';
import type { CleanerApplicationInput, CleanerSettingsInput, ReviewApplicationInput, ScheduleInput } from '@saranjom/shared';
import { audit } from '../../common/audit.js';
import type { AuthUser } from '../../common/auth.js';
import { camel, camelAll } from '../../common/case.js';
import { Db, type Tx } from '../../common/db.js';
import { badRequest, conflict, notFound } from '../../common/errors.js';
import { NotificationsService } from '../notifications/notifications.service.js';

@Injectable()
export class CleanersService {
  constructor(
    private readonly db: Db,
    private readonly notifications: NotificationsService,
  ) {}

  private async assertAreas(tx: Tx, areaIds: string[]) {
    const found = await tx.one<{ count: number }>('select count(*) from public.areas where id = any($1::uuid[])', [areaIds]);
    if (found!.count !== areaIds.length) throw badRequest('invalid_reference');
  }

  async apply(user: AuthUser, input: CleanerApplicationInput) {
    if (user.role !== 'customer') throw conflict('already_staff');
    return this.db.tx(async (tx) => {
      await this.assertAreas(tx, input.areaIds);
      const pending = await tx.one(`select 1 from public.cleaner_applications where user_id = $1 and status = 'pending'`, [user.id]);
      if (pending) throw conflict('application_pending');
      const row = await tx.one<{ id: string }>(
        `insert into public.cleaner_applications (user_id, full_name, phone, experience_years, about, area_ids)
         values ($1, $2, $3, $4, $5, $6) returning id`,
        [user.id, input.fullName, input.phone, input.experienceYears, input.about, input.areaIds],
      );
      await this.notifications.notify(tx, await this.notifications.adminIds(tx), 'application_new', { applicationId: row!.id });
      return row;
    });
  }

  async myApplication(user: AuthUser) {
    const row = await this.db.one<Record<string, unknown>>(
      `select id, status, reject_reason, created_at from public.cleaner_applications where user_id = $1 order by created_at desc limit 1`,
      [user.id],
    );
    return { application: row ? camel(row) : null };
  }

  async listApplications(status: string) {
    return camelAll(
      await this.db.query(
        `select a.id, a.user_id, a.full_name, a.phone, a.experience_years, a.about, a.area_ids, a.status, a.reject_reason, a.created_at, u.email
         from public.cleaner_applications a join auth.users u on u.id = a.user_id
         where a.status = $1::public.application_status order by a.created_at limit 100`,
        [status],
      ),
    );
  }

  async review(admin: AuthUser, id: string, input: ReviewApplicationInput) {
    await this.db.tx(async (tx) => {
      const app = await tx.one<{ user_id: string; status: string; phone: string; experience_years: number; about: string; area_ids: string[] }>(
        'select user_id, status, phone, experience_years, about, area_ids from public.cleaner_applications where id = $1 for update',
        [id],
      );
      if (!app) throw notFound();
      if (app.status !== 'pending') throw conflict('already_reviewed');
      const approved = input.decision === 'approve';
      await tx.query(
        `update public.cleaner_applications set status = $2, reject_reason = $3, reviewed_by = $4, reviewed_at = now() where id = $1`,
        [id, approved ? 'approved' : 'rejected', approved ? null : input.reason, admin.id],
      );
      if (approved) {
        await tx.query(`update public.profiles set role = 'cleaner', phone = $2 where id = $1 and role = 'customer'`, [app.user_id, app.phone]);
        await tx.query(
          `insert into public.cleaner_profiles (user_id, bio, experience_years) values ($1, $2, $3)
           on conflict (user_id) do update set bio = excluded.bio, experience_years = excluded.experience_years, approved_at = now()`,
          [app.user_id, app.about, app.experience_years],
        );
        await this.setAreas(tx, app.user_id, app.area_ids);
      }
      await audit(tx, admin.id, `application.${input.decision}`, 'cleaner_application', id, { userId: app.user_id });
      await this.notifications.notify(tx, [app.user_id], approved ? 'application_approved' : 'application_rejected', {});
    });
    return { ok: true };
  }

  private async setAreas(tx: Tx, cleanerId: string, areaIds: string[]) {
    await tx.query('delete from public.cleaner_areas where cleaner_id = $1', [cleanerId]);
    // Skips districts removed since the application was sent.
    await tx.query(
      'insert into public.cleaner_areas (cleaner_id, area_id) select $1, id from public.areas where id = any($2::uuid[])',
      [cleanerId, areaIds],
    );
  }

  async profile(user: AuthUser) {
    const profile = await this.db.one<Record<string, unknown>>(
      'select bio, experience_years, is_available, rating_avg, rating_count from public.cleaner_profiles where user_id = $1',
      [user.id],
    );
    if (!profile) throw notFound();
    const [areas, schedule, reviews] = await Promise.all([
      this.db.query<{ area_id: string }>('select area_id from public.cleaner_areas where cleaner_id = $1', [user.id]),
      this.db.query(
        `select weekday, to_char(start_time, 'HH24:MI') as "startTime", to_char(end_time, 'HH24:MI') as "endTime"
         from public.cleaner_schedule where cleaner_id = $1 order by weekday`,
        [user.id],
      ),
      this.db.query('select rating, comment, created_at from public.reviews where cleaner_id = $1 and not is_hidden order by created_at desc limit 20', [user.id]),
    ]);
    return { ...camel(profile), areaIds: areas.map((a) => a.area_id), schedule, reviews: camelAll(reviews) };
  }

  async updateProfile(user: AuthUser, input: CleanerSettingsInput) {
    await this.db.tx(async (tx) => {
      await this.assertAreas(tx, input.areaIds);
      const row = await tx.one(
        'update public.cleaner_profiles set bio = $2, experience_years = $3, is_available = $4 where user_id = $1 returning user_id',
        [user.id, input.bio, input.experienceYears, input.isAvailable],
      );
      if (!row) throw notFound();
      await this.setAreas(tx, user.id, input.areaIds);
    });
    return this.profile(user);
  }

  async updateSchedule(user: AuthUser, input: ScheduleInput) {
    await this.db.tx(async (tx) => {
      await tx.query('delete from public.cleaner_schedule where cleaner_id = $1', [user.id]);
      for (const day of input.days) {
        await tx.query('insert into public.cleaner_schedule (cleaner_id, weekday, start_time, end_time) values ($1, $2, $3, $4)', [
          user.id, day.weekday, day.startTime, day.endTime,
        ]);
      }
    });
    return this.profile(user);
  }

  async earnings(user: AuthUser) {
    const totals = await this.db.one<Record<string, number>>(
      `select count(*) as "completedJobs", coalesce(sum(cleaner_earning), 0)::bigint as "total",
         coalesce(sum(cleaner_earning) filter (where date_trunc('month', completed_at at time zone 'Asia/Tashkent')
           = date_trunc('month', now() at time zone 'Asia/Tashkent')), 0)::bigint as "thisMonth"
       from public.bookings where cleaner_id = $1 and status = 'completed'`,
      [user.id],
    );
    const months = await this.db.query(
      `select to_char(date_trunc('month', completed_at at time zone 'Asia/Tashkent'), 'YYYY-MM') as month,
         count(*) as jobs, sum(cleaner_earning)::bigint as total
       from public.bookings where cleaner_id = $1 and status = 'completed' group by 1 order by 1 desc limit 12`,
      [user.id],
    );
    return { ...totals, months };
  }
}
