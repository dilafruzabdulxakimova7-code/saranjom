'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { scheduleSchema } from '@saranjom/shared';
import { useTranslations } from 'next-intl';
import { type FormEvent, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Alert, EmptyState, ErrorAlert } from '@/components/ui/feedback';
import { PageHeader } from '@/components/ui/page';
import { Query } from '@/components/ui/query';
import { useToast } from '@/components/ui/toast';
import { BookingCard } from '@/features/booking/booking-card';
import { api } from '@/lib/api';
import type { Job } from './offers';
import { type CleanerProfile, useCleanerProfile } from './use-cleaner';

const WEEK = [1, 2, 3, 4, 5, 6, 0] as const;

function ScheduleForm({ profile }: { profile: CleanerProfile }) {
  const t = useTranslations('cleaner');
  const staff = useTranslations('staff');
  const day = useTranslations('weekdays');
  const common = useTranslations('common');
  const toast = useToast();
  const queryClient = useQueryClient();
  const [days, setDays] = useState(() => new Map(profile.schedule.map((d) => [d.weekday, d])));
  const [invalid, setInvalid] = useState(false);
  const save = useMutation({
    mutationFn: (body: unknown) => api('/cleaner/schedule', { method: 'PUT', body }),
    onSuccess: () => {
      toast(staff('scheduleSaved'));
      return queryClient.invalidateQueries({ queryKey: ['cleaner-profile'] });
    },
  });
  const set = (weekday: number, value: { startTime: string; endTime: string } | null) => {
    const next = new Map(days);
    if (value) next.set(weekday, { weekday, ...value });
    else next.delete(weekday);
    setDays(next);
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const body = { days: [...days.values()] };
    const ok = scheduleSchema.safeParse(body).success;
    setInvalid(!ok);
    if (ok) save.mutate(body);
  };
  return (
    <form onSubmit={submit} noValidate className="card space-y-2">
      <h2 className="mb-2 text-lg">{staff('weekly')}</h2>
      {WEEK.map((weekday) => {
        const value = days.get(weekday);
        const label = day(`d${weekday}`);
        return (
          <div key={weekday} className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-line pb-2 last:border-0">
            <label className="flex min-h-12 w-36 cursor-pointer items-center gap-2.5 font-semibold">
              <input type="checkbox" className="size-5 accent-emerald-800" checked={!!value} onChange={(e) => set(weekday, e.target.checked ? { startTime: '09:00', endTime: '18:00' } : null)} />
              {label}
            </label>
            {value && (
              <div className="flex flex-wrap items-center gap-2">
                <input type="time" className="input !w-36" aria-label={`${label}: ${t('from')}`} value={value.startTime} onChange={(e) => set(weekday, { startTime: e.target.value, endTime: value.endTime })} />
                <span aria-hidden>–</span>
                <input type="time" className="input !w-36" aria-label={`${label}: ${t('to')}`} value={value.endTime} onChange={(e) => set(weekday, { startTime: value.startTime, endTime: e.target.value })} />
              </div>
            )}
          </div>
        );
      })}
      {invalid && <Alert>{staff('endAfterStart')}</Alert>}
      <ErrorAlert error={save.error} />
      <Button type="submit" busy={save.isPending}>{common('save')}</Button>
    </form>
  );
}

export function Schedule() {
  const t = useTranslations('staff');
  const menu = useTranslations('menu');
  const profile = useCleanerProfile();
  const jobs = useQuery({ queryKey: ['jobs', 'mine'], queryFn: () => api<Job[]>('/cleaner/jobs?scope=mine') });
  return (
    <>
      <PageHeader title={menu('schedule')} subtitle={t('scheduleLead')} />
      <div className="grid items-start gap-5 xl:grid-cols-2">
        <Query query={profile} rows={2}>{(data) => <ScheduleForm profile={data} />}</Query>
        <section>
          <h2 className="mb-3 text-lg">{t('agenda')}</h2>
          <Query query={jobs} rows={2}>
            {(items) => items.length === 0 ? <EmptyState title={t('noUpcoming')} /> : (
              <ul className="space-y-3">{items.map((b) => <BookingCard key={b.id} booking={b} earning={b.cleanerEarning} href={`/cleaner/job/?id=${b.id}`} />)}</ul>
            )}
          </Query>
        </section>
      </div>
    </>
  );
}
