'use client';
import { useQuery } from '@tanstack/react-query';
import { type Booking, BOOKING_STATUSES, type BookingStatus } from '@saranjom/shared';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Suspense, useState } from 'react';
import { Link } from '@/components/link';
import { Button } from '@/components/ui/button';
import { EmptyState, Loading } from '@/components/ui/feedback';
import { SelectField, TextField } from '@/components/ui/form';
import { PageHeader } from '@/components/ui/page';
import { Pager } from '@/components/ui/pager';
import { Query } from '@/components/ui/query';
import { DataTable } from '@/components/ui/table';
import { Tabs } from '@/components/ui/tabs';
import { StatusBadge } from '@/features/booking/status-badge';
import { api } from '@/lib/api';
import { useCatalog } from '@/lib/catalog';
import { useFormat, useLocalized } from '@/lib/format';

type Row = Booking & { customerName: string; cleanerName: string | null; totalCount: number };
type Filters = { q: string; status: BookingStatus | ''; areaId: string; serviceId: string; userId: string; from: string; to: string; sort: 'created' | 'scheduled' };

const EMPTY: Filters = { q: '', status: '', areaId: '', serviceId: '', userId: '', from: '', to: '', sort: 'created' };

function List() {
  const t = useTranslations('panel');
  const menu = useTranslations('menu');
  const common = useTranslations('common');
  const statusName = useTranslations('status');
  const name = useLocalized();
  const { money, dateTime } = useFormat();
  const catalog = useCatalog().data;
  const params = useSearchParams();
  const [filters, setFilters] = useState<Filters>(() => {
    const status = params.get('status') as BookingStatus | null;
    return { ...EMPTY, status: status && BOOKING_STATUSES.includes(status) ? status : '', userId: params.get('userId') ?? '' };
  });
  const [page, setPage] = useState(1);
  const set = (change: Partial<Filters>) => {
    setFilters((f) => ({ ...f, ...change }));
    setPage(1);
  };
  const search = new URLSearchParams({ page: String(page) });
  for (const [key, value] of Object.entries(filters)) if (value.trim()) search.set(key, value.trim());
  const query = useQuery({ queryKey: ['admin-bookings', search.toString()], queryFn: () => api<Row[]>(`/admin/bookings?${search}`), placeholderData: (previous) => previous });
  const dirty = JSON.stringify(filters) !== JSON.stringify(EMPTY);

  return (
    <>
      <PageHeader title={menu('allOrders')} subtitle={t('bookingsLead')} />
      <Tabs label={t('status')} value={filters.status} onChange={(status) => set({ status })}
        items={[{ value: '', label: common('all') }, ...BOOKING_STATUSES.map((s) => ({ value: s, label: statusName(s) }))]} />
      <div className="card mb-4 grid gap-3 !p-4 sm:grid-cols-2 lg:grid-cols-3">
        <TextField label={t('search')} type="search" value={filters.q} maxLength={100} onChange={(e) => set({ q: e.target.value })} />
        <SelectField label={t('service')} value={filters.serviceId} onChange={(e) => set({ serviceId: e.target.value })}>
          <option value="">{common('all')}</option>
          {catalog?.services.map((s) => <option key={s.id} value={s.id}>{name(s)}</option>)}
        </SelectField>
        <SelectField label={t('area')} value={filters.areaId} onChange={(e) => set({ areaId: e.target.value })}>
          <option value="">{common('all')}</option>
          {catalog?.areas.map((a) => <option key={a.id} value={a.id}>{name(a)}</option>)}
        </SelectField>
        <TextField label={t('from')} type="date" value={filters.from} onChange={(e) => set({ from: e.target.value })} />
        <TextField label={t('to')} type="date" value={filters.to} min={filters.from || undefined} onChange={(e) => set({ to: e.target.value })} />
        <SelectField label={t('sort')} value={filters.sort} onChange={(e) => set({ sort: e.target.value as Filters['sort'] })}>
          <option value="created">{t('sortCreated')}</option>
          <option value="scheduled">{t('sortScheduled')}</option>
        </SelectField>
      </div>
      {dirty && (
        <div className="mb-4 flex flex-wrap items-center gap-3">
          {filters.userId && <span className="chip bg-mint-100">{t('onePerson')}</span>}
          <Button variant="outline" onClick={() => set(EMPTY)}>{t('clear')}</Button>
        </div>
      )}
      <Query query={query}>
        {(items) =>
          items.length === 0 ? <EmptyState title={t('noData')} /> : (
            <>
              <p className="mb-2 text-sm text-muted" aria-live="polite">{t('found', { count: items[0]!.totalCount })}</p>
              <DataTable label={menu('allOrders')} rows={items} rowKey={(b) => b.id} columns={[
                { header: t('number'), cell: (b) => <Link href={`/admin/booking/?id=${b.id}`} className="inline-flex min-h-10 items-center font-bold text-emerald-700 underline">№{b.number} · {name({ nameUz: b.serviceNameUz, nameRu: b.serviceNameRu })}</Link> },
                { header: t('customer'), cell: (b) => b.customerName },
                { header: t('cleaner'), cell: (b) => b.cleanerName ?? '—' },
                { header: t('date'), cell: (b) => <span className="whitespace-nowrap tabular-nums">{dateTime(b.scheduledAt)}</span> },
                { header: t('status'), cell: (b) => <StatusBadge status={b.status} /> },
                { header: t('price'), cell: (b) => <span className="whitespace-nowrap font-bold tabular-nums">{money(b.priceTotal)}</span>, align: 'right' },
              ]} />
            </>
          )
        }
      </Query>
      <Pager page={page} total={query.data?.[0]?.totalCount ?? 0} onPage={setPage} />
    </>
  );
}

export const AdminBookings = () => <Suspense fallback={<Loading />}><List /></Suspense>;
