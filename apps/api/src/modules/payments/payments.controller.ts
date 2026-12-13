import { Controller, Headers, HttpCode, Param, ParseUUIDPipe, Post, type RawBodyRequest, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { z } from 'zod';
import { type AuthUser, CurrentUser, Public } from '../../common/auth.js';
import { ApiZod, ZBody } from '../../common/zod.js';
import { PaymentsService } from './payments.service.js';

const simulateSchema = z.strictObject({ outcome: z.enum(['paid', 'failed']) });

@ApiTags('payments')
@ApiBearerAuth()
@Controller('payments')
export class PaymentsController {
  constructor(private readonly payments: PaymentsService) {}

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
