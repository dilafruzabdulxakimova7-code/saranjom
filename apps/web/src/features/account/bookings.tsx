'use client';
import { useQuery } from '@tanstack/react-query';
import type { Booking } from '@saranjom/shared';
import { CalendarPlus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Link } from '@/components/link';
import { EmptyState } from '@/components/ui/feedback';
import { PageHeader } from '@/components/ui/page';
import { Pager } from '@/components/ui/pager';
import { Query } from '@/components/ui/query';
import { Tabs } from '@/components/ui/tabs';
import { BookingCard } from '@/features/booking/booking-card';
import { api } from '@/lib/api';

type Group = 'all' | 'active' | 'completed' | 'cancelled';

export function MyBookings() {
  const t = useTranslations('account');
  const cab = useTranslations('cab');
  const cust = useTranslations('cust');
  const nav = useTranslations('nav');
  const [group, setGroup] = useState<Group>('all');
  const [page, setPage] = useState(1);
  const query = useQuery({
    queryKey: ['bookings', group, page],
    queryFn: () => api<(Booking & { totalCount: number })[]>(`/bookings?page=${page}${group === 'all' ? '' : `&group=${group}`}`),
    refetchInterval: 30_000,
  });
  return (
    <>
      <PageHeader title={t('bookings')} subtitle={cust('ordersLead')}
        actions={<Link href="/book" className="btn btn-primary"><CalendarPlus className="size-4" aria-hidden />{nav('book')}</Link>} />
      <Tabs label={cab('filter')} value={group} onChange={(value) => { setGroup(value); setPage(1); }}
        items={[{ value: 'all', label: cab('all') }, { value: 'active', label: cab('active') }, { value: 'completed', label: cab('done') }, { value: 'cancelled', label: cab('cancelled') }]} />
      <Query query={query}>
        {(items) =>
          items.length === 0 && page === 1 ? (
            <EmptyState title={t('noBookings')}><Link href="/book" className="btn btn-outline">{t('bookFirst')}</Link></EmptyState>
          ) : (
            <>
              <ul className="grid gap-3 xl:grid-cols-2">{items.map((b) => <BookingCard key={b.id} booking={b} href={`/account/booking/?id=${b.id}`} />)}</ul>
              <Pager page={page} total={items[0]?.totalCount ?? 0} onPage={setPage} />
            </>
          )
        }
      </Query>
    </>
  );
}
