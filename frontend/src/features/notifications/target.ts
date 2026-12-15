import type { Role } from '@saranjom/shared';

const BOOKING = { customer: '/account/booking', cleaner: '/cleaner/job', admin: '/admin/booking' };
const HOME = { customer: '/account', cleaner: '/cleaner', admin: '/admin' };

/** The page a notification opens, for the role reading it. */
export function notificationTarget(item: { type: string; data: { bookingId?: string } }, role: Role): string | null {
  const id = item.data.bookingId;
  switch (item.type) {
    case 'announcement':
      return null;
    case 'application_new':
    case 'document_new':
      return '/admin/applications';
    case 'application_approved':
      return '/cleaner';
    case 'application_rejected':
      return '/account/become-cleaner';
    case 'document_reviewed':
      return role === 'cleaner' ? '/cleaner/documents' : '/account/become-cleaner';
    case 'complaint_new':
      return '/admin/complaints';
    case 'complaint_updated':
      return role === 'customer' ? '/account/reviews' : id ? `${BOOKING[role]}/?id=${id}` : null;
    case 'job_available':
    case 'job_offered':
      return '/cleaner/offers';
    case 'message':
      // The admin's /admin/messages is the contact inbox; chat monitoring has its own page.
      {
        const page = role === 'admin' ? '/admin/chats' : `${HOME[role]}/messages`;
        return id ? `${page}/?id=${id}` : page;
      }
    case 'review_new':
      return role === 'cleaner' ? '/cleaner/ratings' : '/admin/reviews';
    default:
      return id ? `${BOOKING[role]}/?id=${id}` : null;
  }
}
