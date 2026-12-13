import { Controller, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { type ModerateReviewInput, moderateReviewSchema, type ReviewInput, reviewSchema } from '@saranjom/shared';
import { z } from 'zod';
import { audit } from '../../common/audit.js';
import { type AuthUser, CurrentUser, Roles } from '../../common/auth.js';
import { camelAll } from '../../common/case.js';
import { Db } from '../../common/db.js';
import { conflict, notFound } from '../../common/errors.js';
import { ApiZod, PAGE_SIZE, pageSchema, ZBody, ZQuery } from '../../common/zod.js';
import { NotificationsService } from '../notifications/notifications.service.js';

const adminSchema = pageSchema.extend({ filter: z.enum(['all', 'consented', 'featured', 'hidden']).default('all') });

const SELECT = `select r.id, r.booking_id, b.number, r.rating, r.comment, r.created_at, r.is_hidden, r.is_featured,
    r.publish_consent, cu.full_name as customer_name, cl.full_name as cleaner_name, count(*) over() as total_count
  from public.reviews r
  join public.bookings b on b.id = r.booking_id
  join public.profiles cu on cu.id = r.customer_id
  join public.profiles cl on cl.id = r.cleaner_id`;

@ApiTags('reviews')
@ApiBearerAuth()
@Controller()
export class ReviewsController {
  constructor(
    private readonly db: Db,
    private readonly notifications: NotificationsService,
  ) {}

  /** One review per completed booking, written by its customer. Reviewing also accepts the work. */
  @Post('bookings/:id/review')
  @ApiZod(reviewSchema)
  async create(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @ZBody(reviewSchema) body: ReviewInput) {
    await this.db.tx(async (tx) => {
      const booking = await tx.one<{ status: string; cleaner_id: string; number: number; confirmed_at: Date | null }>(
        'select status, cleaner_id, number, confirmed_at from public.bookings where id = $1 and customer_id = $2 for update',
        [id, user.id],
      );
      if (!booking) throw notFound();
      if (booking.status !== 'completed') throw conflict('invalid_state', { status: booking.status });
      const row = await tx.one(
        `insert into public.reviews (booking_id, customer_id, cleaner_id, rating, comment, publish_consent)
         values ($1, $2, $3, $4, $5, $6) on conflict (booking_id) do nothing returning id`,
        [id, user.id, booking.cleaner_id, body.rating, body.comment, body.publishConsent],
      );
      if (!row) throw conflict('already_reviewed');
      if (!booking.confirmed_at) {
        await tx.query('update public.bookings set confirmed_at = now() where id = $1', [id]);
        await tx.query(`insert into public.booking_events (booking_id, actor_id, type) values ($1, $2, 'confirmed')`, [id, user.id]);
      }
      await this.notifications.notify(tx, [booking.cleaner_id], 'review_new', { bookingId: id, number: booking.number });
    });
    return { ok: true };
  }

  @Get('reviews/mine')
  async mine(@CurrentUser() user: AuthUser) {
    return camelAll(await this.db.query(`${SELECT} where r.customer_id = $1 order by r.created_at desc limit 100`, [user.id]));
  }

  @Roles('admin')
  @Get('admin/reviews')
  async all(@ZQuery(adminSchema) query: z.infer<typeof adminSchema>) {
    const where = { all: 'true', consented: 'r.publish_consent', featured: 'r.is_featured', hidden: 'r.is_hidden' }[query.filter];
    return camelAll(
      await this.db.query(`${SELECT} where ${where} order by r.created_at desc limit $1 offset $2`, [PAGE_SIZE, (query.page - 1) * PAGE_SIZE]),
    );
  }

  /** Hide an abusive review, or choose one whose author agreed for the public site. */
  @Roles('admin')
  @Patch('admin/reviews/:id')
  @HttpCode(200)
  @ApiZod(moderateReviewSchema)
  async moderate(@CurrentUser() admin: AuthUser, @Param('id', ParseUUIDPipe) id: string, @ZBody(moderateReviewSchema) body: ModerateReviewInput) {
    await this.db.tx(async (tx) => {
      const review = await tx.one<{ is_hidden: boolean; is_featured: boolean; publish_consent: boolean }>(
        'select is_hidden, is_featured, publish_consent from public.reviews where id = $1 for update',
        [id],
      );
      if (!review) throw notFound();
      const hidden = body.isHidden ?? review.is_hidden;
      if (body.isFeatured && (!review.publish_consent || hidden)) throw conflict('consent_required');
      const featured = !hidden && (body.isFeatured ?? review.is_featured);
      await tx.query('update public.reviews set is_hidden = $2, is_featured = $3 where id = $1', [id, hidden, featured]);
      await audit(tx, admin.id, 'review.moderate', 'review', id, body);
    });
    return { ok: true };
  }
}
