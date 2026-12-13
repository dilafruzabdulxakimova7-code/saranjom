import { describe, expect, it } from 'vitest';
import { sign, verifySignature, webhookSchema } from './payment.provider.js';

const secret = 'test-secret-test-secret';
const body = JSON.stringify({ eventId: 'evt_12345678', paymentId: '7b6f6c1a-2f55-4a8e-9a54-0d0f1c2b3a4d', status: 'paid', amount: 100 });

describe('payment webhook signature', () => {
  it('accepts the correct signature', () => expect(verifySignature(body, sign(body, secret), secret)).toBe(true));
  it('rejects a changed body', () => expect(verifySignature(body.replace('100', '1'), sign(body, secret), secret)).toBe(false));
  it('rejects a wrong secret', () => expect(verifySignature(body, sign(body, 'another-secret-value'), secret)).toBe(false));
  it('rejects an empty signature', () => expect(verifySignature(body, '', secret)).toBe(false));
  it('rejects unknown fields', () => expect(webhookSchema.safeParse({ ...JSON.parse(body), extra: 1 }).success).toBe(false));
});
