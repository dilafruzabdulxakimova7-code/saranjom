'use client';
import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Link } from '@/components/link';
import { EmptyState } from '@/components/ui/feedback';
import { PageHeader } from '@/components/ui/page';
import { Query } from '@/components/ui/query';
import { Tabs } from '@/components/ui/tabs';
import { BookingCard } from '@/features/booking/booking-card';
import { api } from '@/lib/api';
import type { Job } from './offers';

export function Jobs() {
  const t = useTranslations('staff');
  const menu = useTranslations('menu');
  const cleaner = useTranslations('cleaner');
  const [scope, setScope] = useState<'mine' | 'history'>('mine');
  const query = useQuery({ queryKey: ['jobs', scope], queryFn: () => api<Job[]>(`/cleaner/jobs?scope=${scope}`), refetchInterval: 20_000 });
  return (
    <>
      <PageHeader title={menu('jobs')} subtitle={t('jobsLead')} />
      <Tabs label={menu('jobs')} value={scope} onChange={setScope} items={[{ value: 'mine', label: t('tabActive') }, { value: 'history', label: t('tabHistory') }]} />
      <Query query={query}>
        {(jobs) =>
          jobs.length === 0 ? (
            <EmptyState title={cleaner('noJobs')}><Link href="/cleaner/offers" className="btn btn-outline">{menu('offers')}</Link></EmptyState>
          ) : (
            <ul className="grid gap-3 xl:grid-cols-2">{jobs.map((job) => <BookingCard key={job.id} booking={job} earning={job.cleanerEarning} href={`/cleaner/job/?id=${job.id}`} />)}</ul>
          )
        }
      </Query>
    </>
  );
}
