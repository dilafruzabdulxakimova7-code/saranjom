import { createHmac, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';

export const webhookSchema = z.strictObject({
  eventId: z.string().min(8).max(100),
  paymentId: z.uuid(),
  status: z.enum(['paid', 'failed', 'cancelled']),
  amount: z.number().int().nonnegative(),
});
export type WebhookEvent = z.infer<typeof webhookSchema>;

export const sign = (body: string | Buffer, secret: string) => createHmac('sha256', secret).update(body).digest('hex');

export function verifySignature(body: string | Buffer, signature: string, secret: string): boolean {
  const expected = Buffer.from(sign(body, secret));
  const given = Buffer.from(signature);
  return expected.length === given.length && timingSafeEqual(expected, given);
}
