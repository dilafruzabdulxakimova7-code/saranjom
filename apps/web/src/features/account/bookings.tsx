'use client';
import { useQuery } from '@tanstack/react-query';
import type { Booking } from '@saranjom/shared';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Link } from '@/components/link';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/feedback';
import { PageHeader } from '@/components/ui/page';
import { Query } from '@/components/ui/query';
import { BookingCard } from '@/features/booking/booking-card';
import { api } from '@/lib/api';

export function MyBookings() {
  const t = useTranslations('account');
  const common = useTranslations('common');
  const nav = useTranslations('nav');
  const [page, setPage] = useState(1);
  const query = useQuery({ queryKey: ['bookings', page], queryFn: () => api<Booking[]>(`/bookings?page=${page}`), refetchInterval: 30_000 });
  return (
    <>
      <PageHeader title={t('bookings')} actions={<Link href="/book" className="btn btn-primary">{nav('book')}</Link>} />
      <Query query={query}>
        {(items) =>
          items.length === 0 && page === 1 ? (
            <EmptyState title={t('noBookings')}><Link href="/book" className="btn btn-outline">{t('bookFirst')}</Link></EmptyState>
          ) : (
            <>
              <ul className="space-y-3">{items.map((b) => <BookingCard key={b.id} booking={b} href={`/account/booking/?id=${b.id}`} />)}</ul>
              <div className="mt-4 flex justify-between">
                <Button variant="outline" disabled={page === 1} onClick={() => setPage(page - 1)}>{common('prev')}</Button>
                <Button variant="outline" disabled={items.length < 20} onClick={() => setPage(page + 1)}>{common('nextPage')}</Button>
              </div>
            </>
          )
        }
      </Query>
    </>
  );
}
