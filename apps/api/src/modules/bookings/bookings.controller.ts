import { Controller, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  assignSchema, BOOKING_STATUSES, cancelBookingSchema, type ChecklistInput, checklistSchema, type CompleteJobInput, completeJobSchema,
  createBookingSchema, type CreateBookingInput,
} from '@saranjom/shared';
import { z } from 'zod';
import { type AuthUser, CurrentUser, Roles } from '../../common/auth.js';
import { ApiZod, pageSchema, ZBody, ZQuery } from '../../common/zod.js';
import { PhotoUrls } from '../uploads/photo-urls.service.js';
import { BookingsService } from './bookings.service.js';

const scopeSchema = z.object({ scope: z.enum(['available', 'mine', 'history']).default('mine') });
const listSchema = pageSchema.extend({ group: z.enum(['active', 'completed', 'cancelled']).optional() });
const adminListSchema = pageSchema.extend({
  status: z.enum(BOOKING_STATUSES).optional(),
  areaId: z.uuid().optional(),
  serviceId: z.uuid().optional(),
  userId: z.uuid().optional(),
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
  sort: z.enum(['created', 'scheduled']).optional(),
});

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
  mine(@CurrentUser() user: AuthUser, @ZQuery(listSchema) query: z.infer<typeof listSchema>) {
    return this.bookings.listForCustomer(user, query.page, query.group);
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

  @Post('bookings/:id/confirm')
  @HttpCode(200)
  async confirm(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.photos.attach(await this.bookings.confirm(user, id));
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
  @ApiZod(completeJobSchema)
  async complete(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @ZBody(completeJobSchema) body: CompleteJobInput) {
    return this.photos.attach(await this.bookings.complete(user, id, body.report ?? null));
  }

  @Roles('cleaner')
  @Patch('cleaner/jobs/:id/checklist')
  @ApiZod(checklistSchema)
  setTask(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @ZBody(checklistSchema) body: ChecklistInput) {
    return this.bookings.setTask(user, id, body.index, body.done);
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
