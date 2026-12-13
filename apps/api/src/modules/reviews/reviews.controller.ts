import { Controller, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { type ReviewInput, reviewSchema } from '@saranjom/shared';
import { type AuthUser, CurrentUser } from '../../common/auth.js';
import { Db } from '../../common/db.js';
import { conflict, notFound } from '../../common/errors.js';
import { ApiZod, ZBody } from '../../common/zod.js';
import { NotificationsService } from '../notifications/notifications.service.js';

@ApiTags('reviews')
@ApiBearerAuth()
@Controller('bookings/:id/review')
export class ReviewsController {
  constructor(
    private readonly db: Db,
    private readonly notifications: NotificationsService,
  ) {}

  /** One review per completed booking, written by its customer. */
  @Post()
  @ApiZod(reviewSchema)
  async create(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @ZBody(reviewSchema) body: ReviewInput) {
    await this.db.tx(async (tx) => {
      const booking = await tx.one<{ status: string; cleaner_id: string; number: number }>(
        'select status, cleaner_id, number from public.bookings where id = $1 and customer_id = $2 for update',
        [id, user.id],
      );
      if (!booking) throw notFound();
      if (booking.status !== 'completed') throw conflict('invalid_state', { status: booking.status });
      const row = await tx.one(
        `insert into public.reviews (booking_id, customer_id, cleaner_id, rating, comment) values ($1, $2, $3, $4, $5)
         on conflict (booking_id) do nothing returning id`,
        [id, user.id, booking.cleaner_id, body.rating, body.comment],
      );
      if (!row) throw conflict('already_reviewed');
      await this.notifications.notify(tx, [booking.cleaner_id], 'review_new', { bookingId: id, number: booking.number });
    });
    return { ok: true };
  }
}
