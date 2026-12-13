'use client';
import { useQuery } from '@tanstack/react-query';
import type { Booking } from '@saranjom/shared';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Link } from '@/components/link';
import { Button } from '@/components/ui/button';
import { EmptyState, ErrorAlert } from '@/components/ui/feedback';
import { PageHeader } from '@/components/ui/page';
import { Query } from '@/components/ui/query';
import { BookingCard } from '@/features/booking/booking-card';
import { useBookingAction } from '@/features/booking/use-booking';
import { api } from '@/lib/api';

type Scope = 'available' | 'mine' | 'history';
type Job = Booking & { cleanerEarning: number };

function Offer({ job }: { job: Job }) {
  const t = useTranslations('cleaner');
  const accept = useBookingAction(job.id, () => api(`/cleaner/jobs/${job.id}/accept`, { method: 'POST' }));
  const reject = useBookingAction(job.id, () => api(`/cleaner/jobs/${job.id}/release`, { method: 'POST' }));
  return (
    <BookingCard booking={job} earning={job.cleanerEarning}>
      {job.cleanerId && <p className="chip mt-2 bg-gold-200 text-gold-700">{t('offered')}</p>}
      <div className="mt-3"><ErrorAlert error={accept.error ?? reject.error} /></div>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button busy={accept.isPending} onClick={() => accept.mutate()}>{t('accept')}</Button>
        {job.cleanerId && <Button variant="danger" busy={reject.isPending} onClick={() => reject.mutate()}>{t('reject')}</Button>}
      </div>
    </BookingCard>
  );
}

export function Jobs() {
  const t = useTranslations('cleaner');
  const [scope, setScope] = useState<Scope>('available');
  const query = useQuery({ queryKey: ['jobs', scope], queryFn: () => api<Job[]>(`/cleaner/jobs?scope=${scope}`), refetchInterval: 20_000 });
  return (
    <>
      <PageHeader title={t('jobs')} />
      <div role="tablist" aria-label={t('jobs')} className="mb-4 flex gap-2 overflow-x-auto">
        {(['available', 'mine', 'history'] as const).map((s) => (
          <button key={s} type="button" role="tab" aria-selected={scope === s} onClick={() => setScope(s)} className={`btn shrink-0 ${scope === s ? 'btn-primary' : 'btn-outline'}`}>{t(s)}</button>
        ))}
      </div>
      <Query query={query}>
        {(jobs) =>
          jobs.length === 0 ? <EmptyState title={t('noJobs')}>{scope === 'available' && <Link href="/cleaner/profile" className="btn btn-outline">{t('areas')}</Link>}</EmptyState> : (
            <ul className="space-y-3">
              {jobs.map((job) =>
                scope === 'available'
                  ? <Offer key={job.id} job={job} />
                  : <BookingCard key={job.id} booking={job} earning={job.cleanerEarning} href={`/cleaner/job/?id=${job.id}`} />,
              )}
            </ul>
          )
        }
      </Query>
    </>
  );
}
