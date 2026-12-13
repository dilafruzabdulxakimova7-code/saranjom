'use client';
import type { BookingDetail } from '@saranjom/shared';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Suspense } from 'react';
import { EmptyState, Loading } from '@/components/ui/feedback';
import { PageHeader } from '@/components/ui/page';
import { Query } from '@/components/ui/query';
import { AssignPanel } from '@/features/admin/assign-panel';
import { useAuth } from '@/features/auth/auth-provider';
import { Chat } from '@/features/chat/chat';
import { useFormat, useLocalized } from '@/lib/format';
import { CancelBooking } from './cancel';
import { CleanerActions } from './cleaner-actions';
import { Complaint } from './complaint';
import { TestPayment } from './payment';
import { Photos } from './photos';
import { Review } from './review';
import { StatusBadge } from './status-badge';
import { useBooking } from './use-booking';

function Info({ booking }: { booking: BookingDetail }) {
  const t = useTranslations('booking');
  const payStatus = useTranslations('payStatus');
  const book = useTranslations('book');
  const name = useLocalized();
  const { money, dateTime } = useFormat();
  const { userId } = useAuth();
  const isCustomer = booking.customerId === userId;
  const person = (p: { fullName: string; phone: string | null }) => (
    <>{p.fullName}{p.phone && <> · <a href={`tel:${p.phone}`} className="font-semibold underline">{p.phone}</a></>}</>
  );
  const rows: [string, React.ReactNode][] = [
    [t('when'), dateTime(booking.scheduledAt)],
    [t('where'), booking.address ? `${name(booking, 'areaName')}, ${booking.address.street}${booking.address.apartment ? `, ${booking.address.apartment}` : ''}` : name(booking, 'areaName')],
    [book('step1'), t('size', { rooms: booking.rooms, bathrooms: booking.bathrooms })],
  ];
  if (booking.extras.length) rows.push([t('extras'), booking.extras.map((e) => name(e)).join(', ')]);
  if (booking.note) rows.push([t('note'), booking.note]);
  if (booking.cleaner) rows.push([t('cleaner'), <>{person(booking.cleaner)} · ★ {booking.cleaner.ratingAvg} ({booking.cleaner.ratingCount})</>]);
  if (!isCustomer && booking.customer) rows.push([t('customer'), person(booking.customer)]);
  rows.push([t('price'), <strong key="p">{money(booking.priceTotal)}</strong>]);
  if (booking.cleanerEarning != null && !isCustomer) rows.push([t('earning'), money(booking.cleanerEarning)]);
  rows.push([t('payment'), `${booking.paymentMethod === 'cash' ? book('cash') : book('testCard')}${booking.paymentStatus ? ` · ${payStatus(booking.paymentStatus)}` : ''}`]);
  if (booking.cancelReason) rows.push([t('cancelReason'), booking.cancelReason]);

  return (
    <dl className="card divide-y divide-line">
      {rows.map(([label, value]) => (
        <div key={label} className="grid gap-1 py-2.5 first:pt-0 last:pb-0 sm:grid-cols-[9rem_1fr]">
          <dt className="text-sm text-muted">{label}</dt>
          <dd className="min-w-0 break-words">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Detail() {
  const id = useSearchParams().get('id') ?? '';
  const t = useTranslations('booking');
  const events = useTranslations('events');
  const errors = useTranslations('errors');
  const name = useLocalized();
  const { dateTime } = useFormat();
  const { userId, profile } = useAuth();
  const query = useBooking(id);
  if (!/^[0-9a-f-]{36}$/i.test(id)) return <EmptyState title={errors('not_found')} />;

  return (
    <Query query={query}>
      {(booking) => {
        const isCustomer = booking.customerId === userId;
        const isCleaner = booking.cleaner?.id === userId;
        const isAdmin = profile?.role === 'admin';
        const canCancel = (isCustomer && ['pending', 'accepted'].includes(booking.status)) || (isAdmin && !['completed', 'cancelled'].includes(booking.status));
        const hasChat = !!booking.cleaner && booking.status !== 'pending';
        return (
          <div className="space-y-4">
            <PageHeader title={name(booking, 'serviceName')} subtitle={t('number', { number: booking.number })} actions={<StatusBadge status={booking.status} />} />
            {isCustomer && booking.status === 'pending' && <p className="rounded-xl bg-gold-200/60 px-4 py-3 text-sm text-gold-700">{t('waiting')}</p>}
            {isCleaner && <CleanerActions booking={booking} />}
            {isAdmin && ['pending', 'accepted'].includes(booking.status) && <AssignPanel bookingId={booking.id} currentId={booking.cleaner?.id ?? null} />}
            <Info booking={booking} />
            {isCustomer && <TestPayment booking={booking} />}
            {booking.status !== 'pending' && <Photos booking={booking} isCleaner={isCleaner} />}
            {hasChat && <Chat bookingId={booking.id} />}
            <Review booking={booking} isCustomer={isCustomer} />
            <section className="card">
              <h2 className="mb-3 text-lg">{t('history')}</h2>
              <ol className="space-y-3 border-l-2 border-mint-200 pl-4">
                {booking.events.map((event, i) => (
                  <li key={i}>
                    <p className="font-semibold">{events(event.type as 'created')}</p>
                    <time className="text-sm text-muted">{dateTime(event.createdAt)}</time>
                  </li>
                ))}
              </ol>
            </section>
            <div className="flex flex-wrap gap-2">
              {canCancel && <CancelBooking booking={booking} />}
              {(isCustomer || (isCleaner && booking.status !== 'pending')) && <Complaint bookingId={booking.id} />}
            </div>
          </div>
        );
      }}
    </Query>
  );
}

export const BookingDetailPage = () => <Suspense fallback={<Loading />}><Detail /></Suspense>;
