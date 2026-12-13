'use client';
import { useQuery } from '@tanstack/react-query';
import type { Booking, BookingStatus, CustomerDashboard } from '@saranjom/shared';
import { ArrowRight, BadgeCheck, CalendarCheck, CalendarPlus, ClipboardList, Heart, Wallet } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link } from '@/components/link';
import { EmptyState } from '@/components/ui/feedback';
import { PageHeader } from '@/components/ui/page';
import { Query } from '@/components/ui/query';
import { Stat } from '@/components/ui/stat';
import { useAuth } from '@/features/auth/auth-provider';
import { StatusBadge } from '@/features/booking/status-badge';
import { NoticeRow, useMarkRead, useNotifications } from '@/features/notifications/list';
import { api } from '@/lib/api';
import { useCatalog } from '@/lib/catalog';
import { useFormat, useLocalized } from '@/lib/format';
import { useGreeting } from './use-greeting';

const PROGRESS: Record<BookingStatus, number> = { pending: 25, accepted: 50, in_progress: 75, completed: 100, cancelled: 0 };

function OrderRow({ booking }: { booking: Booking }) {
  const t = useTranslations('cust');
  const name = useLocalized();
  const { money, dateTime } = useFormat();
  const waiting = booking.status === 'completed';
  return (
    <li>
      <Link href={`/account/booking/?id=${booking.id}`} className={`card card-link block !p-4 ${waiting ? '!border-gold-400 !bg-gold-50' : ''}`}>
        <span className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-extrabold text-emerald-900">{name(booking, 'serviceName')}</span>
          <StatusBadge status={booking.status} />
        </span>
        <span className="mt-1 flex flex-wrap justify-between gap-2 text-sm text-muted">
          <span>{dateTime(booking.scheduledAt)} · {name(booking, 'areaName')}</span>
          <span className="font-bold text-emerald-800">{money(booking.priceTotal)}</span>
        </span>
        {waiting ? (
          <span className="mt-3 flex items-center gap-2 text-sm font-bold text-gold-700"><BadgeCheck className="size-4" aria-hidden />{t('toConfirm')}</span>
        ) : (
          <span className="mt-3 block h-1.5 overflow-hidden rounded-full bg-mint-100" aria-hidden>
            <span className="block h-full rounded-full bg-emerald-700" style={{ width: `${PROGRESS[booking.status]}%` }} />
          </span>
        )}
      </Link>
    </li>
  );
}

function Latest() {
  const t = useTranslations('cust');
  const cab = useTranslations('cab');
  const notices = useNotifications();
  const read = useMarkRead();
  const items = notices.data?.items.slice(0, 4);
  if (!items?.length) return null;
  return (
    <section className="card">
      <div className="mb-1 flex items-center justify-between gap-2">
        <h2 className="text-lg">{t('latest')}</h2>
        <Link href="/account/notifications" className="inline-flex min-h-11 items-center text-sm font-bold text-emerald-700 hover:underline">{cab('viewAll')}</Link>
      </div>
      <ul className="-mx-2.5 divide-y divide-line">{items.map((item) => <NoticeRow key={item.id} item={item} onOpen={(n) => { if (!n.readAt) read.mutate([n.id]); }} />)}</ul>
    </section>
  );
}

export function CustomerHome() {
  const t = useTranslations('cust');
  const cab = useTranslations('cab');
  const nav = useTranslations('nav');
  const { profile } = useAuth();
  const greeting = useGreeting(profile?.full_name);
  const name = useLocalized();
  const { money, date, time } = useFormat();
  const services = useCatalog().data?.services.filter((s) => s.isActive) ?? [];
  const query = useQuery({ queryKey: ['dashboard'], queryFn: () => api<CustomerDashboard>('/dashboard/customer'), refetchInterval: 30_000 });

  return (
    <>
      <PageHeader title={greeting} subtitle={t('dashLead')}
        actions={<Link href="/book" className="btn btn-primary"><CalendarPlus className="size-4" aria-hidden />{nav('book')}</Link>} />
      <Query query={query}>
        {(data) => {
          const favorites = data.favorites.flatMap((slug) => services.filter((s) => s.slug === slug));
          return (
            <div className="space-y-5">
              <ul className="grid grid-cols-2 gap-3 xl:grid-cols-4">
                <Stat tone="dark" Icon={CalendarCheck} label={t('nextService')} value={data.next ? date(data.next.scheduledAt) : '—'}
                  hint={data.next ? `${time(data.next.scheduledAt)} · ${name(data.next, 'serviceName')}` : t('noNext')}
                  href={data.next ? `/account/booking/?id=${data.next.id}` : undefined} />
                <Stat Icon={ClipboardList} label={t('totalOrders')} value={data.counts.total} hint={`${cab('active')}: ${data.counts.active}`} href="/account/bookings" />
                <Stat Icon={BadgeCheck} label={t('completedCount')} value={data.counts.completed} />
                <Stat Icon={Wallet} label={t('spent')} value={money(data.spent)} hint={t('spentHint')} href="/account/payments" />
              </ul>

              <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
                <div className="min-w-0 space-y-5">
                  <section>
                    <h2 className="mb-3 text-lg">{t('activeOrder')}</h2>
                    {data.active.length ? (
                      <ul className="space-y-3">{data.active.map((b) => <OrderRow key={b.id} booking={b} />)}</ul>
                    ) : (
                      <EmptyState title={t('noActive')} hint={t('noActiveHint')}><Link href="/book" className="btn btn-outline">{nav('book')}</Link></EmptyState>
                    )}
                  </section>
                  <section className="card">
                    <h2 className="text-lg">{t('quick')}</h2>
                    <p className="mb-3 mt-1 text-sm text-muted">{t('quickText')}</p>
                    <ul className="flex flex-wrap gap-2">
                      {services.map((s) => (
                        <li key={s.id}><Link href={`/book?service=${s.slug}`} className="btn btn-outline">{name(s)}<ArrowRight className="size-4" aria-hidden /></Link></li>
                      ))}
                    </ul>
                  </section>
                </div>
                <div className="min-w-0 space-y-5">
                  <section className="card">
                    <h2 className="mb-2 text-lg">{t('favorites')}</h2>
                    {favorites.length ? (
                      <ul className="divide-y divide-line">
                        {favorites.map((s) => (
                          <li key={s.id}>
                            <Link href={`/book?service=${s.slug}`} className="flex min-h-12 items-center justify-between gap-3 py-2 font-semibold hover:underline">
                              <span className="flex min-w-0 items-center gap-2"><Heart className="size-4 shrink-0 fill-danger text-danger" aria-hidden /><span className="truncate">{name(s)}</span></span>
                              <ArrowRight className="size-4 shrink-0 text-muted" aria-hidden />
                            </Link>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-sm text-muted">{t('noFavorites')} <Link href="/account/favorites" className="font-bold text-emerald-700 underline">{cab('open')}</Link></p>
                    )}
                  </section>
                  <Latest />
                </div>
              </div>
            </div>
          );
        }}
      </Query>
    </>
  );
}
