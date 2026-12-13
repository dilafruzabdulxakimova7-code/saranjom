'use client';
import { useQuery } from '@tanstack/react-query';
import { type AdminDashboard, BOOKING_STATUSES, type BookingStatus } from '@saranjom/shared';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/feedback';
import { PageHeader } from '@/components/ui/page';
import { Query } from '@/components/ui/query';
import { DataTable } from '@/components/ui/table';
import { Tabs } from '@/components/ui/tabs';
import { api } from '@/lib/api';
import { useFormat, useLocalized } from '@/lib/format';
import { RankedBars } from './charts';
import { type Measure, OrdersChart, type Period, useSeriesColumns } from './orders-chart';

export const useAdminDashboard = () => useQuery({ queryKey: ['analytics'], queryFn: () => api<AdminDashboard>('/admin/analytics'), refetchInterval: 60_000 });

const STATUS_TOTAL: Record<BookingStatus, 'pending' | 'accepted' | 'inProgress' | 'completed' | 'cancelled'> = {
  pending: 'pending', accepted: 'accepted', in_progress: 'inProgress', completed: 'completed', cancelled: 'cancelled',
};

function Breakdown({ title, rows }: { title: string; rows: AdminDashboard['byService'] }) {
  const t = useTranslations('panel');
  const name = useLocalized();
  const { money } = useFormat();
  return (
    <section className="card">
      <h2 className="mb-4 text-lg">{title}</h2>
      {rows.length ? <RankedBars rows={rows.map((r) => ({ label: name(r), value: r.count, detail: t('completedSum', { sum: money(r.total) }) }))} /> : <EmptyState title={t('noData')} />}
    </section>
  );
}

function Charts({ data }: { data: AdminDashboard }) {
  const t = useTranslations('panel');
  const status = useTranslations('status');
  const [period, setPeriod] = useState<Period>('day');
  const [measure, setMeasure] = useState<Measure>('count');
  const [table, setTable] = useState(false);
  const columns = useSeriesColumns();
  const series = { day: data.daily, week: data.weekly, month: data.monthly }[period];
  const title = t(measure === 'count' ? 'count' : 'sum');
  return (
    <div className="space-y-5">
      {/* One row of filters; it scopes the chart and its table. */}
      <div className="flex flex-wrap gap-x-6">
        <Tabs label={t('period')} value={period} onChange={setPeriod} items={(['day', 'week', 'month'] as const).map((value) => ({ value, label: t(value) }))} />
        <Tabs label={t('measure')} value={measure} onChange={setMeasure} items={[{ value: 'count', label: t('count') }, { value: 'total', label: t('sum') }]} />
      </div>
      <section className="card">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg">{title}</h2>
          <Button variant="outline" onClick={() => setTable(!table)}>{table ? t('showChart') : t('showTable')}</Button>
        </div>
        {table ? <DataTable label={title} columns={columns} rows={[...series].reverse()} rowKey={(p) => p.key} /> : <OrdersChart series={series} measure={measure} label={title} />}
        {measure === 'total' && <p className="mt-2 text-xs text-muted">{t('sumNote')}</p>}
      </section>
      <div className="grid items-start gap-5 lg:grid-cols-2 2xl:grid-cols-3">
        <Breakdown title={t('byService')} rows={data.byService} />
        <Breakdown title={t('byArea')} rows={data.byArea} />
        <section className="card">
          <h2 className="mb-4 text-lg">{t('byStatus')}</h2>
          <RankedBars rows={BOOKING_STATUSES.map((s) => ({ label: status(s), value: data.totals[STATUS_TOTAL[s]] }))} />
        </section>
      </div>
    </div>
  );
}

export function Analytics() {
  const t = useTranslations('panel');
  const menu = useTranslations('menu');
  return (
    <>
      <PageHeader title={menu('analytics')} subtitle={t('analyticsLead')} />
      <Query query={useAdminDashboard()}>{(data) => <Charts data={data} />}</Query>
    </>
  );
}
