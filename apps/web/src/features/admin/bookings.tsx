'use client';
import { type Booking, BOOKING_STATUSES } from '@saranjom/shared';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/feedback';
import { SelectField, TextField } from '@/components/ui/form';
import { PageHeader } from '@/components/ui/page';
import { Query } from '@/components/ui/query';
import { BookingCard } from '@/features/booking/booking-card';
import { useAdminList } from './use-admin';

export function AdminBookings() {
  const t = useTranslations('admin');
  const common = useTranslations('common');
  const statusName = useTranslations('status');
  const [status, setStatus] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const params = new URLSearchParams({ page: String(page), ...(status && { status }), ...(q.trim() && { q: q.trim() }) });
  const query = useAdminList<Booking[]>('admin-bookings', `/admin/bookings?${params}`);
  return (
    <>
      <PageHeader title={t('bookings')} />
      <div className="mb-4 grid gap-3 sm:grid-cols-2">
        <TextField label={t('searchBookings')} type="search" value={q} maxLength={100} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
        <SelectField label={t('status')} value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
          <option value="">{common('all')}</option>
          {BOOKING_STATUSES.map((s) => <option key={s} value={s}>{statusName(s)}</option>)}
        </SelectField>
      </div>
      <Query query={query}>
        {(items) =>
          items.length === 0 ? <EmptyState title={t('empty')} /> : (
            <ul className="space-y-3">{items.map((b) => <BookingCard key={b.id} booking={b} href={`/admin/booking/?id=${b.id}`} />)}</ul>
          )
        }
      </Query>
      <div className="mt-4 flex justify-between">
        <Button variant="outline" disabled={page === 1} onClick={() => setPage(page - 1)}>{common('prev')}</Button>
        <Button variant="outline" disabled={(query.data?.length ?? 0) < 20} onClick={() => setPage(page + 1)}>{common('nextPage')}</Button>
      </div>
    </>
  );
}
