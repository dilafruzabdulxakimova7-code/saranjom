import { describe, expect, it } from 'vitest';
import { notificationTarget } from './target';

const of = (type: string, bookingId?: string) => ({ type, data: { bookingId } });

describe('where a notification leads', () => {
  it('keeps each role inside its own area', () => {
    expect(notificationTarget(of('booking_completed', 'b1'), 'customer')).toBe('/account/booking/?id=b1');
    expect(notificationTarget(of('booking_cancelled', 'b1'), 'cleaner')).toBe('/cleaner/job/?id=b1');
    expect(notificationTarget(of('booking_new', 'b1'), 'admin')).toBe('/admin/booking/?id=b1');
    expect(notificationTarget(of('message', 'b1'), 'cleaner')).toBe('/cleaner/messages/?id=b1');
    expect(notificationTarget(of('message', 'b1'), 'admin')).toBe('/admin/chats/?id=b1');
    expect(notificationTarget(of('document_reviewed'), 'customer')).toBe('/account/become-cleaner');
    expect(notificationTarget(of('document_reviewed'), 'cleaner')).toBe('/cleaner/documents');
  });

  it('has no page for an announcement', () => {
    expect(notificationTarget(of('announcement'), 'customer')).toBeNull();
  });
});
