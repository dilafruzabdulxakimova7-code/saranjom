import { Controller, Get, HttpCode, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { type ComplaintInput, complaintSchema, type ResolveComplaintInput, resolveComplaintSchema } from '@saranjom/shared';
import { z } from 'zod';
import { audit } from '../../common/audit.js';
import { type AuthUser, CurrentUser, Roles } from '../../common/auth.js';
import { camelAll } from '../../common/case.js';
import { Db } from '../../common/db.js';
import { conflict, notFound } from '../../common/errors.js';
import { ApiZod, ZBody, ZQuery } from '../../common/zod.js';
import { NotificationsService } from '../notifications/notifications.service.js';

const filterSchema = z.object({ status: z.enum(['open', 'in_review', 'resolved', 'rejected']).optional() });
const SELECT = `select c.id, c.booking_id, b.number as booking_number, c.author_id, p.full_name as author_name, c.subject, c.body,
    c.status, c.admin_response, c.created_at
  from public.complaints c join public.bookings b on b.id = c.booking_id join public.profiles p on p.id = c.author_id`;

@ApiTags('complaints')
@ApiBearerAuth()
@Controller()
export class ComplaintsController {
  constructor(
    private readonly db: Db,
    private readonly notifications: NotificationsService,
  ) {}

  @Get('complaints')
  async mine(@CurrentUser() user: AuthUser) {
    return camelAll(await this.db.query(`${SELECT} where c.author_id = $1 order by c.created_at desc limit 50`, [user.id]));
  }

  @Post('bookings/:id/complaints')
  @ApiZod(complaintSchema)
  async create(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @ZBody(complaintSchema) body: ComplaintInput) {
    return this.db.tx(async (tx) => {
      const booking = await tx.one<{ number: number }>(
        `select number from public.bookings where id = $1 and (customer_id = $2 or (cleaner_id = $2 and accepted_at is not null))`,
        [id, user.id],
      );
      if (!booking) throw notFound();
      const open = await tx.one(`select 1 from public.complaints where booking_id = $1 and author_id = $2 and status in ('open', 'in_review')`, [id, user.id]);
      if (open) throw conflict('complaint_open');
      const row = await tx.one<{ id: string }>('insert into public.complaints (booking_id, author_id, subject, body) values ($1, $2, $3, $4) returning id', [
        id, user.id, body.subject, body.body,
      ]);
      await this.notifications.notify(tx, await this.notifications.adminIds(tx), 'complaint_new', { bookingId: id, number: booking.number });
      return row;
    });
  }

  @Roles('admin')
  @Get('admin/complaints')
  async all(@ZQuery(filterSchema) query: z.infer<typeof filterSchema>) {
    return camelAll(
      await this.db.query(`${SELECT} where ($1::public.complaint_status is null or c.status = $1) order by c.created_at desc limit 100`, [query.status ?? null]),
    );
  }

  @Roles('admin')
  @Post('admin/complaints/:id/resolve')
  @HttpCode(200)
  @ApiZod(resolveComplaintSchema)
  async resolve(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @ZBody(resolveComplaintSchema) body: ResolveComplaintInput) {
    await this.db.tx(async (tx) => {
      const row = await tx.one<{ author_id: string; booking_id: string }>(
        'update public.complaints set status = $2, admin_response = $3, resolved_by = $4 where id = $1 returning author_id, booking_id',
        [id, body.status, body.response, user.id],
      );
      if (!row) throw notFound();
      await audit(tx, user.id, 'complaint.resolve', 'complaint', id, { status: body.status });
      await this.notifications.notify(tx, [row.author_id], 'complaint_updated', { bookingId: row.booking_id });
    });
    return { ok: true };
  }
}
