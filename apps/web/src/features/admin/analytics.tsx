'use client';
import { useQuery } from '@tanstack/react-query';
import type { BookingStatus } from '@saranjom/shared';
import { useTranslations } from 'next-intl';
import { Link } from '@/components/link';
import { PageHeader } from '@/components/ui/page';
import { Query } from '@/components/ui/query';
import { api } from '@/lib/api';
import { useFormat, useLocalized } from '@/lib/format';

interface Data {
  totals: { customers: number; cleaners: number; bookings: number; pendingApplications: number; openComplaints: number; overdue: number; revenue: number; commission: number };
  byStatus: { status: BookingStatus; count: number }[];
  byService: { nameUz: string; nameRu: string; count: number }[];
  daily: { day: string; count: number }[];
}

function Bars({ rows }: { rows: { label: string; value: number }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="space-y-2 text-sm">
      {rows.map((r) => (
        <li key={r.label} className="grid grid-cols-[9rem_1fr_2.5rem] items-center gap-2">
          <span className="truncate">{r.label}</span>
          <span className="h-2.5 rounded-full bg-mint-100"><span className="block h-full rounded-full bg-emerald-700" style={{ width: `${(r.value / max) * 100}%` }} /></span>
          <span className="text-right font-semibold tabular-nums">{r.value}</span>
        </li>
      ))}
    </ul>
  );
}

export function Analytics() {
  const t = useTranslations('admin');
  const status = useTranslations('status');
  const name = useLocalized();
  const { money } = useFormat();
  const query = useQuery({ queryKey: ['analytics'], queryFn: () => api<Data>('/admin/analytics'), refetchInterval: 60_000 });
  return (
    <>
      <PageHeader title={t('overview')} />
      <Query query={query}>
        {({ totals, byStatus, byService, daily }) => (
          <div className="space-y-4">
            <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {([
                ['customers', totals.customers, '/admin/users'],
                ['cleaners', totals.cleaners, '/admin/users'],
                ['totalBookings', totals.bookings, '/admin/bookings'],
                ['revenue', money(totals.revenue), '/admin/bookings'],
                ['commission', money(totals.commission), '/admin/bookings'],
                ['pendingApplications', totals.pendingApplications, '/admin/applications'],
                ['openComplaints', totals.openComplaints, '/admin/complaints'],
                ['overdue', totals.overdue, '/admin/bookings'],
              ] as const).map(([key, value, href]) => (
                <li key={key} className="card">
                  <Link href={href} className="block"><p className="text-sm text-muted">{t(key)}</p><p className="mt-1 text-xl font-extrabold text-emerald-800">{value}</p></Link>
                </li>
              ))}
            </ul>
            <div className="grid gap-4 lg:grid-cols-2">
              <section className="card"><h2 className="mb-3 text-lg">{t('byStatus')}</h2><Bars rows={byStatus.map((r) => ({ label: status(r.status), value: r.count }))} /></section>
              <section className="card"><h2 className="mb-3 text-lg">{t('topServices')}</h2><Bars rows={byService.map((r) => ({ label: name(r), value: r.count }))} /></section>
            </div>
            <section className="card">
              <h2 className="mb-3 text-lg">{t('last14')}</h2>
              <Bars rows={daily.map((d) => ({ label: d.day.slice(5), value: d.count }))} />
            </section>
          </div>
        )}
      </Query>
    </>
  );
}
