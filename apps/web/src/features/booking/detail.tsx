'use client';
import type { BookingDetail } from '@saranjom/shared';
import { ChevronLeft, MessagesSquare, Repeat } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Suspense, useState } from 'react';
import { Link } from '@/components/link';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { EmptyState, Loading } from '@/components/ui/feedback';
import { PageHeader } from '@/components/ui/page';
import { Query } from '@/components/ui/query';
import { AssignPanel } from '@/features/admin/assign-panel';
import { useAuth } from '@/features/auth/auth-provider';
import { Chat } from '@/features/chat/chat';
import { useCatalog } from '@/lib/catalog';
import { useFormat, useLocalized } from '@/lib/format';
import { CancelBooking } from './cancel';
import { Checklist } from './checklist';
import { CleanerActions } from './cleaner-actions';
import { Complaint } from './complaint';
import { ConfirmWork } from './confirm-work';
import { TestPayment } from './payment';
import { Photos } from './photos';
import { Review } from './review';
import { StatusBadge } from './status-badge';
import { Timeline } from './timeline';
import { useBooking } from './use-booking';

function Info({ booking }: { booking: BookingDetail }) {
  const t = useTranslations('booking');
  const account = useTranslations('account');
  const payStatus = useTranslations('payStatus');
  const book = useTranslations('book');
  const wizard = useTranslations('wizard');
  const name = useLocalized();
  const { money, dateTime } = useFormat();
  const { userId } = useAuth();
  const isCustomer = booking.customerId === userId;
  const person = (p: { fullName: string; phone: string | null }) => (
    <>{p.fullName}{p.phone && <> · <a href={`tel:${p.phone}`} className="inline-flex min-h-10 items-center font-semibold underline">{p.phone}</a></>}</>
  );
  const rows: [string, React.ReactNode][] = [
    [t('when'), dateTime(booking.scheduledAt)],
    [t('where'), booking.address ? `${name(booking, 'areaName')}, ${booking.address.street}${booking.address.apartment ? `, ${booking.address.apartment}` : ''}` : name(booking, 'areaName')],
    [wizard('stepHome'), t('size', { rooms: booking.rooms, bathrooms: booking.bathrooms })],
  ];
  if (booking.address?.notes) rows.push([account('notes'), booking.address.notes]);
  if (booking.extras.length) rows.push([t('extras'), booking.extras.map((e) => name(e)).join(', ')]);
  if (booking.note) rows.push([t('note'), booking.note]);
  if (booking.cleaner) rows.push([t('cleaner'), <span className="flex items-center gap-2"><Avatar name={booking.cleaner.fullName} className="size-9 text-xs" /><span className="min-w-0">{person(booking.cleaner)} · ★ {booking.cleaner.ratingAvg} ({booking.cleaner.ratingCount})</span></span>]);
  if (!isCustomer && booking.customer) rows.push([t('customer'), person(booking.customer)]);
  rows.push([t('price'), <strong key="p">{money(booking.priceTotal)}</strong>]);
  if (booking.cleanerEarning != null && !isCustomer) rows.push([t('earning'), money(booking.cleanerEarning)]);
  rows.push([t('payment'), `${booking.paymentMethod === 'cash' ? book('cash') : book('testCard')}${booking.paymentStatus ? ` · ${payStatus(booking.paymentStatus)}` : ''}`]);
  if (booking.cancelReason) rows.push([t('cancelReason'), booking.cancelReason]);

  return (
    <dl className="card divide-y divide-line">
      {rows.map(([label, value], i) => (
        <div key={`${label}-${i}`} className="grid gap-1 py-2.5 first:pt-0 last:pb-0 sm:grid-cols-[9rem_1fr]">
          <dt className="text-sm text-muted">{label}</dt>
          <dd className="min-w-0 break-words">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Admins open a private conversation deliberately; it is not loaded with the page. */
function MonitoredChat({ booking }: { booking: BookingDetail }) {
  const cab = useTranslations('cab');
  const [open, setOpen] = useState(false);
  const names = {
    [booking.customerId]: booking.customer?.fullName ?? '',
    ...(booking.cleaner && { [booking.cleaner.id]: booking.cleaner.fullName }),
  };
  if (open) return <Chat bookingId={booking.id} names={names} />;
  return (
    <div className="card space-y-3">
      <p className="text-sm text-muted">{cab('monitorNote')}</p>
      <Button variant="outline" onClick={() => setOpen(true)}><MessagesSquare className="size-4" aria-hidden />{cab('chatsTitle')}</Button>
    </div>
  );
}

const LIST = { customer: '/account/bookings', cleaner: '/cleaner/jobs', admin: '/admin/bookings' } as const;

function Detail() {
  const id = useSearchParams().get('id') ?? '';
  const t = useTranslations('booking');
  const cust = useTranslations('cust');
  const events = useTranslations('events');
  const errors = useTranslations('errors');
  const menu = useTranslations('menu');
  const name = useLocalized();
  const { dateTime } = useFormat();
  const { userId, profile } = useAuth();
  const services = useCatalog().data?.services;
  const query = useBooking(id);
  if (!/^[0-9a-f-]{36}$/i.test(id)) return <EmptyState title={errors('not_found')} />;
  const role = profile?.role ?? 'customer';

  return (
    <Query query={query}>
      {(booking) => {
        const isCustomer = booking.customerId === userId;
        const isCleaner = booking.cleaner?.id === userId;
        const isAdmin = role === 'admin';
        const closed = booking.status === 'completed' || booking.status === 'cancelled';
        const canCancel = (isCustomer && ['pending', 'accepted'].includes(booking.status)) || (isAdmin && !closed);
        // A cleaner who never accepted gets no customer from the server: chat, photos and complaints stay closed.
        const notTaken = isCleaner && !booking.customer;
        const started = booking.status !== 'pending' && !notTaken;
        const hasChat = !!booking.cleaner && started;
        const slug = services?.find((s) => s.id === booking.serviceId)?.slug;
        return (
          <div className="space-y-4">
            <Link href={LIST[role]} className="inline-flex min-h-11 items-center gap-1 text-sm font-bold text-emerald-700 hover:underline">
              <ChevronLeft className="size-4" aria-hidden />{menu(role === 'admin' ? 'allOrders' : role === 'cleaner' ? 'jobs' : 'orders')}
            </Link>
            <PageHeader title={name(booking, 'serviceName')} subtitle={`${t('number', { number: booking.number })} · ${dateTime(booking.scheduledAt)}`} actions={<StatusBadge status={booking.status} />} />
            {isCustomer && booking.status === 'pending' && <p className="rounded-xl bg-gold-200/60 px-4 py-3 text-sm text-gold-700">{t('waiting')}</p>}
            <Timeline booking={booking} />
            {isCustomer && <ConfirmWork booking={booking} />}
            {isCleaner && <CleanerActions booking={booking} />}
            {isAdmin && !closed && <AssignPanel bookingId={booking.id} currentId={booking.cleaner?.id ?? null} />}
            <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
              <div className="min-w-0 space-y-4">
                <Info booking={booking} />
                {isCustomer && <TestPayment booking={booking} />}
                {started && <Checklist booking={booking} canTick={isCleaner && booking.status === 'in_progress'} />}
                {booking.completionReport && (
                  <section className="card">
                    <h2 className="mb-2 text-lg">{cust('report')}</h2>
                    <p className="whitespace-pre-wrap break-words">{booking.completionReport}</p>
                  </section>
                )}
                {started && <Photos booking={booking} isCleaner={isCleaner} />}
                <Review booking={booking} isCustomer={isCustomer} />
              </div>
              <div className="min-w-0 space-y-4">
                {hasChat && (isAdmin ? <MonitoredChat booking={booking} /> : <Chat bookingId={booking.id} />)}
                <section className="card">
                  <h2 className="mb-3 text-lg">{t('history')}</h2>
                  <ol className="space-y-3 border-l-2 border-mint-200 pl-4">
                    {booking.events.map((event, i) => (
                      <li key={i}>
                        <p className="text-sm font-semibold">{events(event.type as 'created')}</p>
                        {event.note && <p className="text-sm text-muted">{event.note}</p>}
                        <time className="text-xs text-muted">{dateTime(event.createdAt)}</time>
                      </li>
                    ))}
                  </ol>
                </section>
                <div className="flex flex-wrap gap-2">
                  {isCustomer && closed && slug && (
                    <Link href={`/book?service=${slug}`} className="btn btn-outline"><Repeat className="size-4" aria-hidden />{cust('bookAgain')}</Link>
                  )}
                  {canCancel && <CancelBooking booking={booking} />}
                  {(isCustomer || (isCleaner && started)) && <Complaint bookingId={booking.id} />}
                </div>
              </div>
            </div>
          </div>
        );
      }}
    </Query>
  );
}

export const BookingDetailPage = () => <Suspense fallback={<Loading />}><Detail /></Suspense>;
