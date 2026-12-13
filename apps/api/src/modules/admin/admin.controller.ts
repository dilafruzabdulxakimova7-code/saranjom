import { Controller, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { type AnnouncementInput, announcementSchema, ROLES, type UpdateUserInput, updateUserSchema } from '@saranjom/shared';
import { z } from 'zod';
import { audit } from '../../common/audit.js';
import { type AuthUser, CurrentUser, Roles } from '../../common/auth.js';
import { camelAll } from '../../common/case.js';
import { Db } from '../../common/db.js';
import { conflict, notFound } from '../../common/errors.js';
import { ApiZod, PAGE_SIZE, pageSchema, ZBody, ZQuery } from '../../common/zod.js';
import { NotificationsService } from '../notifications/notifications.service.js';

const usersSchema = pageSchema.extend({ role: z.enum(ROLES).optional() });

@ApiTags('admin')
@ApiBearerAuth()
@Roles('admin')
@Controller('admin')
export class AdminController {
  constructor(
    private readonly db: Db,
    private readonly notifications: NotificationsService,
  ) {}

  @Get('users')
  async users(@ZQuery(usersSchema) query: z.infer<typeof usersSchema>) {
    const rows = await this.db.query(
      `select p.id, u.email, p.full_name, p.phone, p.role, p.is_blocked, p.created_at, u.email_confirmed_at
       from public.profiles p join auth.users u on u.id = p.id
       where ($1::public.user_role is null or p.role = $1)
         and ($2::text is null or p.full_name ilike '%' || $2 || '%' or u.email ilike '%' || $2 || '%' or p.phone like '%' || $2 || '%')
       order by p.created_at desc limit $3 offset $4`,
      [query.role ?? null, query.q || null, PAGE_SIZE, (query.page - 1) * PAGE_SIZE],
    );
    return camelAll(rows);
  }

  @Patch('users/:id')
  @ApiZod(updateUserSchema)
  async updateUser(@CurrentUser() admin: AuthUser, @Param('id', ParseUUIDPipe) id: string, @ZBody(updateUserSchema) body: UpdateUserInput) {
    // Stops an admin from locking themselves (and possibly everyone) out.
    if (id === admin.id) throw conflict('cannot_edit_self');
    await this.db.tx(async (tx) => {
      const user = await tx.one<{ role: string; is_blocked: boolean }>('select role, is_blocked from public.profiles where id = $1 for update', [id]);
      if (!user) throw notFound();
      const role = body.role ?? user.role;
      const blocked = body.isBlocked ?? user.is_blocked;
      await tx.query('update public.profiles set role = $2, is_blocked = $3 where id = $1', [id, role, blocked]);
      if (role === 'cleaner') await tx.query('insert into public.cleaner_profiles (user_id) values ($1) on conflict do nothing', [id]);
      // Jobs of a removed or blocked cleaner go back to the pool.
      if (user.role === 'cleaner' && (role !== 'cleaner' || blocked)) {
        const released = await tx.query<{ id: string; number: number; customer_id: string }>(
          `update public.bookings set status = 'pending', cleaner_id = null, accepted_at = null
           where cleaner_id = $1 and status in ('pending', 'accepted') returning id, number, customer_id`,
          [id],
        );
        for (const booking of released) {
          await this.notifications.notify(tx, [booking.customer_id], 'booking_released', { bookingId: booking.id, number: booking.number });
        }
      }
      await audit(tx, admin.id, 'user.update', 'profile', id, body);
    });
    return { ok: true };
  }

  @Get('analytics')
  async analytics() {
    const [totals, byStatus, byService, daily] = await Promise.all([
      this.db.one(
        `select (select count(*) from public.profiles where role = 'customer') as customers,
           (select count(*) from public.profiles where role = 'cleaner') as cleaners,
           (select count(*) from public.bookings) as bookings,
           (select count(*) from public.cleaner_applications where status = 'pending') as "pendingApplications",
           (select count(*) from public.complaints where status in ('open', 'in_review')) as "openComplaints",
           (select count(*) from public.bookings where status = 'accepted' and scheduled_at < now() - interval '30 minutes') as overdue,
           (select coalesce(sum(price_total), 0)::bigint from public.bookings where status = 'completed') as revenue,
           (select coalesce(sum(price_total - cleaner_earning), 0)::bigint from public.bookings where status = 'completed') as commission`,
      ),
      this.db.query('select status, count(*) as count from public.bookings group by status'),
      this.db.query(
        `select s.name_uz as "nameUz", s.name_ru as "nameRu", count(b.id) as count from public.services s
         join public.bookings b on b.service_id = s.id group by s.id order by count desc limit 5`,
      ),
      this.db.query(
        `select to_char(d, 'YYYY-MM-DD') as day, count(b.id) as count
         from generate_series((now() at time zone 'Asia/Tashkent')::date - 13, (now() at time zone 'Asia/Tashkent')::date, '1 day') d
         left join public.bookings b on (b.created_at at time zone 'Asia/Tashkent')::date = d group by d order by d`,
      ),
    ]);
    return { totals, byStatus, byService, daily };
  }

  @Get('audit')
  async auditLog(@ZQuery(pageSchema) query: z.infer<typeof pageSchema>) {
    return camelAll(
      await this.db.query(
        `select l.id, l.action, l.entity, l.entity_id, l.meta, l.created_at, p.full_name as actor_name
         from public.audit_logs l left join public.profiles p on p.id = l.actor_id order by l.id desc limit $1 offset $2`,
        [PAGE_SIZE, (query.page - 1) * PAGE_SIZE],
      ),
    );
  }

  @Post('announcements')
  @HttpCode(200)
  @ApiZod(announcementSchema)
  async announce(@CurrentUser() admin: AuthUser, @ZBody(announcementSchema) body: AnnouncementInput) {
    const role = { all: null, customers: 'customer', cleaners: 'cleaner' }[body.audience];
    return this.db.tx(async (tx) => {
      const users = await tx.query<{ id: string }>(
        'select id from public.profiles where not is_blocked and ($1::public.user_role is null or role = $1) limit 10000',
        [role],
      );
      await this.notifications.notify(tx, users.map((u) => u.id), 'announcement', { title: body.title, body: body.body });
      await audit(tx, admin.id, 'announcement.send', 'notification', null, { ...body, recipients: users.length });
      return { recipients: users.length };
    });
  }

  @Get('contact-messages')
  async contactMessages() {
    return camelAll(await this.db.query('select id, name, contact, message, handled, created_at from public.contact_messages order by handled, created_at desc limit 100'));
  }

  @Post('contact-messages/:id/handled')
  @HttpCode(204)
  async handled(@Param('id', ParseUUIDPipe) id: string) {
    await this.db.query('update public.contact_messages set handled = true where id = $1', [id]);
  }
}
