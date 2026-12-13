import { Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { assignSchema, BOOKING_STATUSES, cancelBookingSchema, createBookingSchema, type CreateBookingInput } from '@saranjom/shared';
import { z } from 'zod';
import { type AuthUser, CurrentUser, Roles } from '../../common/auth.js';
import { ApiZod, pageSchema, ZBody, ZQuery } from '../../common/zod.js';
import { PhotoUrls } from '../uploads/photo-urls.service.js';
import { BookingsService } from './bookings.service.js';

const scopeSchema = z.object({ scope: z.enum(['available', 'mine', 'history']).default('mine') });
const adminListSchema = pageSchema.extend({ status: z.enum(BOOKING_STATUSES).optional() });

@ApiTags('bookings')
@ApiBearerAuth()
@Controller()
export class BookingsController {
  constructor(
    private readonly bookings: BookingsService,
    private readonly photos: PhotoUrls,
  ) {}

  @Post('bookings')
  @ApiZod(createBookingSchema)
  async create(@CurrentUser() user: AuthUser, @ZBody(createBookingSchema) body: CreateBookingInput) {
    return this.photos.attach(await this.bookings.create(user, body));
  }

  @Get('bookings')
  mine(@CurrentUser() user: AuthUser, @Query('page') page?: string) {
    return this.bookings.listForCustomer(user, pageSchema.parse({ page: page || 1 }).page);
  }

  @Get('bookings/:id')
  async detail(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.photos.attach(await this.bookings.detail(user, id));
  }

  @Post('bookings/:id/cancel')
  @HttpCode(200)
  @ApiZod(cancelBookingSchema)
  async cancel(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @ZBody(cancelBookingSchema) body: { reason: string | null }) {
    return this.photos.attach(await this.bookings.cancel(user, id, body.reason));
  }

  @Roles('cleaner')
  @Get('cleaner/jobs')
  jobs(@CurrentUser() user: AuthUser, @ZQuery(scopeSchema) query: z.infer<typeof scopeSchema>) {
    return this.bookings.listForCleaner(user, query.scope);
  }

  @Roles('cleaner')
  @Post('cleaner/jobs/:id/accept')
  @HttpCode(200)
  async accept(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.photos.attach(await this.bookings.accept(user, id));
  }

  @Roles('cleaner')
  @Post('cleaner/jobs/:id/release')
  @HttpCode(200)
  release(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.bookings.release(user, id);
  }

  @Roles('cleaner')
  @Post('cleaner/jobs/:id/start')
  @HttpCode(200)
  async start(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.photos.attach(await this.bookings.start(user, id));
  }

  @Roles('cleaner')
  @Post('cleaner/jobs/:id/complete')
  @HttpCode(200)
  async complete(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.photos.attach(await this.bookings.complete(user, id));
  }

  @Roles('admin')
  @Get('admin/bookings')
  adminList(@CurrentUser() user: AuthUser, @ZQuery(adminListSchema) query: z.infer<typeof adminListSchema>) {
    return this.bookings.adminList(user, query);
  }

  @Roles('admin')
  @Get('admin/bookings/:id/candidates')
  candidates(@Param('id', ParseUUIDPipe) id: string) {
    return this.bookings.candidates(id);
  }

  @Roles('admin')
  @Post('admin/bookings/:id/assign')
  @HttpCode(200)
  @ApiZod(assignSchema)
  async assign(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @ZBody(assignSchema) body: { cleanerId: string }) {
    return this.photos.attach(await this.bookings.assign(user, id, body.cleanerId));
  }
}
