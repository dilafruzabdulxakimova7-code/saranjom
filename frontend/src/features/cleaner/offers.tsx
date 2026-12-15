'use client';
import { useQuery } from '@tanstack/react-query';
import type { Booking } from '@saranjom/shared';
import { CalendarX2, Check } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link } from '@/components/link';
import { Button } from '@/components/ui/button';
import { EmptyState, ErrorAlert } from '@/components/ui/feedback';
import { PageHeader } from '@/components/ui/page';
import { Query } from '@/components/ui/query';
import { useToast } from '@/components/ui/toast';
import { BookingCard } from '@/features/booking/booking-card';
import { useBookingAction } from '@/features/booking/use-booking';
import { api } from '@/lib/api';

export type Job = Booking & { cleanerEarning: number; hasConflict?: boolean };

function Offer({ job }: { job: Job }) {
  const t = useTranslations('cleaner');
  const staff = useTranslations('staff');
  const toast = useToast();
  const accept = useBookingAction(job.id, async () => {
    await api(`/cleaner/jobs/${job.id}/accept`, { method: 'POST' });
    toast(staff('jobAccepted'));
  });
  const reject = useBookingAction(job.id, async () => {
    await api(`/cleaner/jobs/${job.id}/release`, { method: 'POST' });
    toast(staff('jobRejected'));
  });
  return (
    <BookingCard booking={job} earning={job.cleanerEarning}>
      {job.cleanerId && <p className="chip mt-2 bg-gold-200 text-gold-700">{t('offered')}</p>}
      {job.hasConflict && <p className="mt-2 flex items-center gap-2 text-sm font-semibold text-danger"><CalendarX2 className="size-4" aria-hidden />{staff('clash')}</p>}
      <div className="mt-3"><ErrorAlert error={accept.error ?? reject.error} /></div>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button busy={accept.isPending} disabled={job.hasConflict || reject.isPending} onClick={() => accept.mutate()}><Check className="size-4" aria-hidden />{t('accept')}</Button>
        {job.cleanerId && <Button variant="danger" busy={reject.isPending} onClick={() => reject.mutate()}>{t('reject')}</Button>}
      </div>
    </BookingCard>
  );
}

export function Offers() {
  const t = useTranslations('staff');
  const menu = useTranslations('menu');
  const cleaner = useTranslations('cleaner');
  const query = useQuery({ queryKey: ['jobs', 'available'], queryFn: () => api<Job[]>('/cleaner/jobs?scope=available'), refetchInterval: 20_000 });
  return (
    <>
      <PageHeader title={menu('offers')} subtitle={t('offersLead')} />
      <Query query={query}>
        {(jobs) =>
          jobs.length === 0 ? (
            <EmptyState title={cleaner('noJobs')} hint={t('offersEmptyHint')}>
              <div className="flex flex-wrap justify-center gap-2">
                <Link href="/cleaner/areas" className="btn btn-outline">{menu('areas')}</Link>
                <Link href="/cleaner/services" className="btn btn-outline">{menu('serviceTypes')}</Link>
              </div>
            </EmptyState>
          ) : (
            <ul className="grid gap-3 xl:grid-cols-2">{jobs.map((job) => <Offer key={job.id} job={job} />)}</ul>
          )
        }
      </Query>
    </>
  );
}
