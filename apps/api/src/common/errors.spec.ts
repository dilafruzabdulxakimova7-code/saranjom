import { PayloadTooLargeException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { conflict, toResponse } from './errors.js';

describe('toResponse', () => {
  it('keeps the code and details of an application error', () => {
    expect(toResponse(conflict('price_changed', { total: 5 }))).toEqual({ status: 409, body: { statusCode: 409, code: 'price_changed', total: 5 } });
  });
  it('maps an exclusion violation to a schedule conflict', () => {
    expect(toResponse({ code: '23P01' }).body.code).toBe('schedule_conflict');
  });
  it('reports a lost database as 503', () => {
    expect(toResponse({ code: 'ECONNREFUSED' }).status).toBe(503);
  });
  it('never leaks the message of an unknown error', () => {
    expect(toResponse(new Error('password=hunter2'))).toEqual({ status: 500, body: { statusCode: 500, code: 'internal' } });
  });
  it('names a too large upload', () => {
    expect(toResponse(new PayloadTooLargeException()).body.code).toBe('too_large');
  });
});
