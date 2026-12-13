import { Controller, Get, Headers, HttpCode, Param, ParseUUIDPipe, Post, type RawBodyRequest, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { z } from 'zod';
import { type AuthUser, CurrentUser, Public } from '../../common/auth.js';
import { camelAll } from '../../common/case.js';
import { Db } from '../../common/db.js';
import { ApiZod, PAGE_SIZE, pageSchema, ZBody, ZQuery } from '../../common/zod.js';
import { PaymentsService } from './payments.service.js';

const simulateSchema = z.strictObject({ outcome: z.enum(['paid', 'failed']) });

@ApiTags('payments')
@ApiBearerAuth()
@Controller('payments')
export class PaymentsController {
  constructor(
    private readonly payments: PaymentsService,
    private readonly db: Db,
  ) {}

  /** A customer sees payments for their own orders; an admin sees them all. */
  @Get()
  async history(@CurrentUser() user: AuthUser, @ZQuery(pageSchema) query: z.infer<typeof pageSchema>) {
    return camelAll(
      await this.db.query(
        `select p.id, p.booking_id, b.number, p.provider, p.amount, p.status, p.created_at, cu.full_name as customer_name,
           count(*) over() as total_count
         from public.payments p join public.bookings b on b.id = p.booking_id join public.profiles cu on cu.id = b.customer_id
         where ($1::uuid is null or b.customer_id = $1)
         order by p.created_at desc limit $2 offset $3`,
        [user.role === 'admin' ? null : user.id, PAGE_SIZE, (query.page - 1) * PAGE_SIZE],
      ),
    );
  }

  @Post('checkout/:bookingId')
  checkout(@CurrentUser() user: AuthUser, @Param('bookingId', ParseUUIDPipe) bookingId: string) {
    return this.payments.checkout(user, bookingId);
  }

  @Post(':paymentId/simulate')
  @ApiZod(simulateSchema)
  simulate(@CurrentUser() user: AuthUser, @Param('paymentId', ParseUUIDPipe) paymentId: string, @ZBody(simulateSchema) body: z.infer<typeof simulateSchema>) {
    return this.payments.simulate(user, paymentId, body.outcome);
  }

  @Public()
  @Post('webhooks/:provider')
  @HttpCode(200)
  webhook(@Param('provider') provider: string, @Headers('x-signature') signature: string | undefined, @Req() request: RawBodyRequest<Request>) {
    return this.payments.handleWebhook(provider, request.rawBody, signature ?? '');
  }
}
