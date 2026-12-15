'use client';
import { useQuery } from '@tanstack/react-query';
import type { Booking } from '@saranjom/shared';
import { AlertTriangle, BadgeCheck, Ban, CalendarClock, CalendarDays, Clock, Star, UserCheck, Users, UserRoundCheck, Wallet } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link } from '@/components/link';
import { EmptyState } from '@/components/ui/feedback';
import { PageHeader } from '@/components/ui/page';
import { Query } from '@/components/ui/query';
import { Stat } from '@/components/ui/stat';
import { useGreeting } from '@/features/account/use-greeting';
import { useAuth } from '@/features/auth/auth-provider';
import { BookingCard } from '@/features/booking/booking-card';
import { api } from '@/lib/api';
import { useFormat } from '@/lib/format';
import { useAdminDashboard } from './analytics';
import { OrdersChart } from './orders-chart';

function Waiting() {
  const t = useTranslations('panel');
  const query = useQuery({ queryKey: ['admin-bookings', 'waiting'], queryFn: () => api<Booking[]>('/admin/bookings?status=pending&sort=scheduled'), refetchInterval: 30_000 });
  return (
    <section>
      <h2 className="mb-3 text-lg">{t('waiting')}</h2>
      <Query query={query} rows={2}>
        {(items) => items.length === 0 ? <EmptyState title={t('noWaiting')} /> : (
          <ul className="space-y-3">{items.slice(0, 5).map((b) => <BookingCard key={b.id} booking={b} href={`/admin/booking/?id=${b.id}`} />)}</ul>
        )}
      </Query>
    </section>
  );
}

export function AdminHome() {
  const t = useTranslations('panel');
  const { profile } = useAuth();
  const greeting = useGreeting(profile?.full_name);
  const { money } = useFormat();
  return (
    <>
      <PageHeader title={greeting} subtitle={t('dashLead')} />
      <Query query={useAdminDashboard()}>
        {({ totals, rating, daily }) => (
          <div className="space-y-5">
            <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 2xl:grid-cols-5">
              <Stat tone="dark" Icon={CalendarDays} label={t('today')} value={totals.today} hint={t('inProgress', { count: totals.inProgress })} href="/admin/bookings" />
              <Stat Icon={Clock} label={t('pending')} value={totals.pending} href="/admin/bookings?status=pending" />
              <Stat Icon={BadgeCheck} label={t('completed')} value={totals.completed} href="/admin/bookings?status=completed" />
              <Stat Icon={Ban} label={t('cancelled')} value={totals.cancelled} href="/admin/bookings?status=cancelled" />
              <Stat Icon={CalendarClock} tone={totals.overdue ? 'alert' : undefined} label={t('overdue')} value={totals.overdue} href="/admin/bookings?status=accepted" />
              <Stat Icon={Wallet} label={t('revenue')} value={money(totals.revenue)} hint={t('commission', { sum: money(totals.commission) })} href="/admin/payments" />
              <Stat Icon={Users} label={t('customers')} value={totals.customers} href="/admin/customers" />
              <Stat Icon={UserRoundCheck} label={t('activeCleaners')} value={totals.activeCleaners} href="/admin/cleaners" />
              <Stat Icon={UserCheck} label={t('pendingStaff')} value={totals.pendingApplications} hint={totals.pendingDocuments ? t('pendingDocs', { count: totals.pendingDocuments }) : undefined} href="/admin/applications" />
              <Stat Icon={AlertTriangle} tone={totals.openComplaints ? 'alert' : undefined} label={t('complaints')} value={totals.openComplaints} href="/admin/complaints" />
              <Stat Icon={Star} label={t('rating')} value={rating.count ? `★ ${rating.avg}` : '—'} hint={t('ratingCount', { count: rating.count })} href="/admin/reviews" />
            </ul>
            <div className="grid items-start gap-5 xl:grid-cols-2">
              <section className="card">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-lg">{t('orders14')}</h2>
                  <Link href="/admin/analytics" className="btn btn-ghost btn-sm">{t('allAnalytics')}</Link>
                </div>
                <OrdersChart series={daily} measure="count" label={t('orders14')} />
              </section>
              <Waiting />
            </div>
          </div>
        )}
      </Query>
    </>
  );
}
