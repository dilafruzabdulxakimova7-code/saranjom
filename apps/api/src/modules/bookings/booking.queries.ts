import type { BookingDetail, Role } from '@saranjom/shared';
import { camel } from '../../common/case.js';

/** `extra` adds columns to the list, e.g. a per-viewer flag. */
export const bookingSelect = (extra = '') => `
  select ${extra ? `${extra},` : ''} b.id, b.number, b.status, b.customer_id, b.cleaner_id, b.service_id, b.area_id, b.rooms, b.bathrooms, b.extras,
         b.scheduled_at, b.ends_at, b.duration_minutes, b.price_total, b.price_breakdown, b.cleaner_earning,
         b.payment_method, b.note, b.cancel_reason, b.address_snapshot, b.accepted_at, b.created_at, b.confirmed_at, b.checklist, b.completion_report,
         s.name_uz as service_name_uz, s.name_ru as service_name_ru, a.name_uz as area_name_uz, a.name_ru as area_name_ru,
         (select p.status from public.payments p where p.booking_id = b.id order by (p.status = 'paid') desc, p.created_at desc limit 1) as payment_status
  from public.bookings b
  join public.services s on s.id = b.service_id
  join public.areas a on a.id = b.area_id`;

export const BOOKING_SELECT = bookingSelect();

/** True when the cleaner has not limited their service types, or picked this one. */
export const offersService = (cleaner: string, service: string) =>
  `(not exists (select 1 from public.cleaner_services x where x.cleaner_id = ${cleaner})
    or exists (select 1 from public.cleaner_services x where x.cleaner_id = ${cleaner} and x.service_id = ${service}))`;

export interface BookingRow extends Record<string, unknown> {
  id: string;
  number: number;
  status: BookingDetail['status'];
  customer_id: string;
  cleaner_id: string | null;
  area_id: string;
  scheduled_at: Date;
  accepted_at: Date | null;
  price_total: number;
  cleaner_earning: number;
  payment_method: string;
  address_snapshot: BookingDetail['address'];
}

/**
 * Removes what the viewer may not see. A cleaner who has not accepted the job (it is open, offered to
 * them, or was cancelled first) gets the district, size and pay, but no street, note or customer identity.
 */
export function present(row: BookingRow, viewer: { id: string; role: Role }) {
  const { address_snapshot, cleaner_earning, accepted_at, ...rest } = row;
  const isCustomer = row.customer_id === viewer.id;
  const isAdmin = viewer.role === 'admin';
  const isCommittedCleaner = row.cleaner_id === viewer.id && !!accepted_at;
  const full = isCustomer || isAdmin || isCommittedCleaner;
  const booking = camel<Record<string, unknown>>(rest);
  return {
    ...booking,
    customerId: full ? row.customer_id : '',
    note: full ? booking.note : null,
    completionReport: full ? booking.completionReport : null,
    address: full ? address_snapshot : null,
    cleanerEarning: isAdmin || row.cleaner_id === viewer.id || !isCustomer ? cleaner_earning : null,
  };
}
