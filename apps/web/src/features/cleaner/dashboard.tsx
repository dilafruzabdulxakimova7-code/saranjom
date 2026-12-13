'use client';
import { useQuery } from '@tanstack/react-query';
import type { Booking, CleanerDashboard } from '@saranjom/shared';
import { BadgeCheck, BriefcaseBusiness, CalendarCheck, Inbox, Star, Wallet } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link } from '@/components/link';
import { EmptyState, ErrorAlert } from '@/components/ui/feedback';
import { PageHeader } from '@/components/ui/page';
import { Query } from '@/components/ui/query';
import { Stat } from '@/components/ui/stat';
import { useGreeting } from '@/features/account/use-greeting';
import { useAuth } from '@/features/auth/auth-provider';
import { BookingCard } from '@/features/booking/booking-card';
import { api } from '@/lib/api';
import { useFormat } from '@/lib/format';
import { type CleanerProfile, useCleanerProfile, useSaveCleaner } from './use-cleaner';

/** The one switch a cleaner needs daily: stop or resume new offers. */
function Availability({ profile }: { profile: CleanerProfile }) {
  const t = useTranslations('staff');
  const save = useSaveCleaner(profile, t('availabilitySaved'));
  const on = save.isPending ? !!save.variables.isAvailable : profile.isAvailable;
  return (
    <div className="card !p-4">
      <label className="flex cursor-pointer items-center justify-between gap-4">
        <span>
          <span className="block font-bold text-emerald-900">{t('availability')}</span>
          <span className="block text-sm text-muted">{on ? t('availableOn') : t('availableOff')}</span>
        </span>
        <input type="checkbox" role="switch" className="peer sr-only" checked={on} disabled={save.isPending} onChange={(e) => save.mutate({ isAvailable: e.target.checked })} />
        <span aria-hidden className="relative h-7 w-12 shrink-0 rounded-full bg-line transition-colors after:absolute after:left-1 after:top-1 after:size-5 after:rounded-full after:bg-white after:shadow after:transition-transform peer-checked:bg-emerald-700 peer-checked:after:translate-x-5 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-gold-600" />
      </label>
      <ErrorAlert error={save.error} />
    </div>
  );
}

function Jobs({ items }: { items: Booking[] }) {
  return <ul className="space-y-3">{items.map((b) => <BookingCard key={b.id} booking={b} href={`/cleaner/job/?id=${b.id}`} />)}</ul>;
}

export function CleanerHome() {
  const t = useTranslations('staff');
  const { profile: me } = useAuth();
  const greeting = useGreeting(me?.full_name);
  const { money } = useFormat();
  const profile = useCleanerProfile().data;
  const query = useQuery({ queryKey: ['dashboard'], queryFn: () => api<CleanerDashboard>('/dashboard/cleaner'), refetchInterval: 30_000 });
  return (
    <>
      <PageHeader title={greeting} subtitle={t('dashLead')} />
      <Query query={query}>
        {(data) => (
          <div className="space-y-5">
            {profile && <Availability profile={profile} />}
            <ul className="grid grid-cols-2 gap-3 lg:grid-cols-3">
              <Stat tone="dark" Icon={Inbox} label={t('offers')} value={data.counts.offers} href="/cleaner/offers" />
              <Stat Icon={CalendarCheck} label={t('acceptedJobs')} value={data.counts.accepted} href="/cleaner/jobs" />
              <Stat Icon={BadgeCheck} label={t('doneJobs')} value={data.counts.completed} href="/cleaner/jobs" />
              <Stat Icon={Wallet} label={t('earnedTotal')} value={money(data.earnings.total)} href="/cleaner/earnings" />
              <Stat Icon={BriefcaseBusiness} label={t('earnedMonth')} value={money(data.earnings.thisMonth)} href="/cleaner/earnings" />
              <Stat Icon={Star} label={t('rating')} value={data.rating.count ? `★ ${data.rating.avg}` : '—'} hint={t('ratingCount', { count: data.rating.count })} href="/cleaner/ratings" />
            </ul>
            <div className="grid items-start gap-5 xl:grid-cols-2">
              <section>
                <h2 className="mb-3 text-lg">{t('today')}</h2>
                {data.today.length ? <Jobs items={data.today} /> : <EmptyState title={t('noToday')} />}
              </section>
              <section>
                <h2 className="mb-3 text-lg">{t('upcoming')}</h2>
                {data.upcoming.length ? <Jobs items={data.upcoming} /> : (
                  <EmptyState title={t('noUpcoming')}><Link href="/cleaner/offers" className="btn btn-outline">{t('offers')}</Link></EmptyState>
                )}
              </section>
            </div>
          </div>
        )}
      </Query>
    </>
  );
}
