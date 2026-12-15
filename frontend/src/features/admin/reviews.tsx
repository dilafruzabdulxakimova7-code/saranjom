'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ReviewRecord } from '@saranjom/shared';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Link } from '@/components/link';
import { Button } from '@/components/ui/button';
import { EmptyState, ErrorAlert } from '@/components/ui/feedback';
import { PageHeader } from '@/components/ui/page';
import { Pager } from '@/components/ui/pager';
import { Query } from '@/components/ui/query';
import { Stars } from '@/components/ui/stars';
import { Tabs } from '@/components/ui/tabs';
import { useToast } from '@/components/ui/toast';
import { api } from '@/lib/api';
import { useFormat } from '@/lib/format';

type Filter = 'all' | 'consented' | 'featured' | 'hidden';
type Row = ReviewRecord & { totalCount: number };

export function ReviewsAdmin() {
  const t = useTranslations('panel');
  const menu = useTranslations('menu');
  const booking = useTranslations('booking');
  const { date } = useFormat();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<Filter>('all');
  const [page, setPage] = useState(1);
  const query = useQuery({ queryKey: ['admin-reviews', filter, page], queryFn: () => api<Row[]>(`/admin/reviews?filter=${filter}&page=${page}`) });
  const moderate = useMutation({
    mutationFn: ({ id, ...body }: { id: string; isHidden?: boolean; isFeatured?: boolean }) => api(`/admin/reviews/${id}`, { method: 'PATCH', body }),
    onSuccess: async () => {
      await Promise.all([['admin-reviews'], ['analytics']].map((queryKey) => queryClient.invalidateQueries({ queryKey })));
      toast(t('saved'));
    },
  });
  return (
    <>
      <PageHeader title={menu('ratingsAdmin')} subtitle={t('reviewsLead')} />
      <Tabs label={menu('ratingsAdmin')} value={filter} onChange={(value) => { setFilter(value); setPage(1); }}
        items={(['all', 'consented', 'featured', 'hidden'] as const).map((value) => ({ value, label: t(value) }))} />
      <ErrorAlert error={moderate.error} />
      <Query query={query}>
        {(items) =>
          items.length === 0 ? <EmptyState title={t('noData')} /> : (
            <ul className="grid items-start gap-4 lg:grid-cols-2">
              {items.map((r) => (
                <li key={r.id} className="card space-y-2">
                  <div className="flex items-center justify-between gap-2"><Stars value={r.rating} /><time className="text-sm text-muted">{date(r.createdAt)}</time></div>
                  <p className="text-sm">
                    <strong>{r.customerName}</strong> → {r.cleanerName} ·{' '}
                    <Link href={`/admin/booking/?id=${r.bookingId}`} className="inline-flex min-h-10 items-center font-bold text-emerald-700 underline">{booking('number', { number: r.number })}</Link>
                  </p>
                  {r.comment && <p className="break-words">{r.comment}</p>}
                  <div className="flex flex-wrap gap-1.5">
                    <span className={`chip ${r.publishConsent ? 'bg-mint-100' : 'bg-sand'}`}>{t(r.publishConsent ? 'consent' : 'noConsent')}</span>
                    {r.isFeatured && <span className="chip bg-gold-200 text-gold-700">{t('featured')}</span>}
                    {r.isHidden && <span className="chip bg-danger-50 text-danger">{t('hidden')}</span>}
                  </div>
                  <div className="flex flex-wrap gap-2 border-t border-line pt-3">
                    {r.publishConsent && !r.isHidden && (
                      <Button variant="outline" disabled={moderate.isPending} onClick={() => moderate.mutate({ id: r.id, isFeatured: !r.isFeatured })}>{t(r.isFeatured ? 'unfeature' : 'feature')}</Button>
                    )}
                    <Button variant={r.isHidden ? 'outline' : 'danger'} disabled={moderate.isPending} onClick={() => moderate.mutate({ id: r.id, isHidden: !r.isHidden })}>{t(r.isHidden ? 'unhide' : 'hide')}</Button>
                  </div>
                </li>
              ))}
            </ul>
          )
        }
      </Query>
      <Pager page={page} total={query.data?.[0]?.totalCount ?? 0} onPage={setPage} />
    </>
  );
}
