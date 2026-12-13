'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { cleanerSettingsSchema, scheduleSchema } from '@saranjom/shared';
import { useTranslations } from 'next-intl';
import { type FormEvent, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Alert, ErrorAlert } from '@/components/ui/feedback';
import { TextArea, TextField } from '@/components/ui/form';
import { PageHeader } from '@/components/ui/page';
import { Query } from '@/components/ui/query';
import { api } from '@/lib/api';
import { AreaPicker } from './area-picker';

export interface CleanerProfile {
  bio: string;
  experienceYears: number;
  isAvailable: boolean;
  ratingAvg: number;
  ratingCount: number;
  areaIds: string[];
  schedule: { weekday: number; startTime: string; endTime: string }[];
  reviews: { rating: number; comment: string | null; createdAt: string }[];
}

export const useCleanerProfile = () => useQuery({ queryKey: ['cleaner-profile'], queryFn: () => api<CleanerProfile>('/cleaner/profile') });

function ProfileForm({ profile }: { profile: CleanerProfile }) {
  const t = useTranslations('cleaner');
  const common = useTranslations('common');
  const errors = useTranslations('errors');
  const queryClient = useQueryClient();
  const [bio, setBio] = useState(profile.bio);
  const [years, setYears] = useState(String(profile.experienceYears));
  const [available, setAvailable] = useState(profile.isAvailable);
  const [areaIds, setAreaIds] = useState(profile.areaIds);
  const [invalid, setInvalid] = useState(false);
  const save = useMutation({
    mutationFn: (body: unknown) => api('/cleaner/profile', { method: 'PUT', body }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['cleaner-profile'] }),
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const body = { bio, experienceYears: Number(years || 0), isAvailable: available, areaIds };
    const ok = cleanerSettingsSchema.safeParse(body).success;
    setInvalid(!ok);
    if (ok) save.mutate(body);
  };
  return (
    <form onSubmit={submit} noValidate className="card space-y-4">
      <label className="flex min-h-11 cursor-pointer items-center gap-3 font-semibold">
        <input type="checkbox" className="size-5 accent-emerald-800" checked={available} onChange={(e) => setAvailable(e.target.checked)} />
        {t('isAvailable')}
      </label>
      <TextArea label={t('bio')} value={bio} maxLength={1000} onChange={(e) => setBio(e.target.value)} />
      <TextField label={t('experience')} type="number" min={0} max={60} value={years} onChange={(e) => setYears(e.target.value)} />
      <AreaPicker legend={t('areas')} value={areaIds} onChange={setAreaIds} />
      {invalid && <Alert>{errors('validation')}</Alert>}
      <ErrorAlert error={save.error} />
      {save.isSuccess && <Alert tone="success">{common('saved')}</Alert>}
      <Button type="submit" busy={save.isPending}>{common('save')}</Button>
    </form>
  );
}

const WEEK = [1, 2, 3, 4, 5, 6, 0] as const;

function ScheduleForm({ profile }: { profile: CleanerProfile }) {
  const t = useTranslations('cleaner');
  const day = useTranslations('weekdays');
  const common = useTranslations('common');
  const errors = useTranslations('errors');
  const queryClient = useQueryClient();
  const [days, setDays] = useState(() => new Map(profile.schedule.map((d) => [d.weekday, d])));
  const [invalid, setInvalid] = useState(false);
  const save = useMutation({
    mutationFn: (body: unknown) => api('/cleaner/schedule', { method: 'PUT', body }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['cleaner-profile'] }),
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
    <form onSubmit={submit} noValidate className="card mt-4 space-y-3">
      <h2 className="text-lg">{t('schedule')}</h2>
      {WEEK.map((weekday) => {
        const value = days.get(weekday);
        const label = day(`d${weekday}`);
        return (
          <div key={weekday} className="flex flex-wrap items-center gap-2">
            <label className="flex min-h-11 w-36 cursor-pointer items-center gap-2 font-medium">
              <input type="checkbox" className="size-4 accent-emerald-800" checked={!!value} onChange={(e) => set(weekday, e.target.checked ? { startTime: '09:00', endTime: '18:00' } : null)} />
              {label}
            </label>
            {value && (
              <>
                <input type="time" className="input !w-32" aria-label={`${label}: ${t('from')}`} value={value.startTime} onChange={(e) => set(weekday, { startTime: e.target.value, endTime: value.endTime })} />
                <span aria-hidden>–</span>
                <input type="time" className="input !w-32" aria-label={`${label}: ${t('to')}`} value={value.endTime} onChange={(e) => set(weekday, { startTime: value.startTime, endTime: e.target.value })} />
              </>
            )}
          </div>
        );
      })}
      {invalid && <Alert>{errors('validation')}</Alert>}
      <ErrorAlert error={save.error} />
      {save.isSuccess && <Alert tone="success">{common('saved')}</Alert>}
      <Button type="submit" busy={save.isPending}>{common('save')}</Button>
    </form>
  );
}

export function CleanerSettings() {
  const t = useTranslations('cleaner');
  return (
    <>
      <PageHeader title={t('profile')} />
      <Query query={useCleanerProfile()}>
        {(profile) => (
          <>
            <ProfileForm profile={profile} />
            <ScheduleForm profile={profile} />
          </>
        )}
      </Query>
    </>
  );
}
