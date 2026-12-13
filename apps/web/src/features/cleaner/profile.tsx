'use client';
import { cleanerSettingsSchema } from '@saranjom/shared';
import { useTranslations } from 'next-intl';
import { type FormEvent, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Alert, ErrorAlert } from '@/components/ui/feedback';
import { TextArea, TextField } from '@/components/ui/form';
import { Query } from '@/components/ui/query';
import { ProfilePage } from '@/features/account/profile';
import { type CleanerProfile, useCleanerProfile, useSaveCleaner } from './use-cleaner';

function WorkProfile({ profile }: { profile: CleanerProfile }) {
  const t = useTranslations('staff');
  const cleaner = useTranslations('cleaner');
  const common = useTranslations('common');
  const errors = useTranslations('errors');
  const [bio, setBio] = useState(profile.bio);
  const [years, setYears] = useState(String(profile.experienceYears));
  const [showPublicly, setShowPublicly] = useState(profile.showPublicly);
  const [invalid, setInvalid] = useState(false);
  const save = useSaveCleaner(profile, common('saved'));
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const change = { bio, experienceYears: Number(years || 0), showPublicly };
    const ok = cleanerSettingsSchema.pick({ bio: true, experienceYears: true }).safeParse({ bio: change.bio, experienceYears: change.experienceYears }).success;
    setInvalid(!ok);
    if (ok) save.mutate(change);
  };
  return (
    <form onSubmit={submit} noValidate className="card mt-5 max-w-2xl space-y-4">
      <TextArea label={t('aboutMe')} value={bio} maxLength={1000} onChange={(e) => setBio(e.target.value)} />
      <TextField label={cleaner('experience')} type="number" inputMode="numeric" min={0} max={60} value={years} onChange={(e) => setYears(e.target.value)} />
      <label className="flex cursor-pointer items-start gap-3">
        <input type="checkbox" className="mt-0.5 size-5 shrink-0 accent-emerald-800" checked={showPublicly} onChange={(e) => setShowPublicly(e.target.checked)} />
        <span>
          <span className="block font-semibold">{t('showPublicly')}</span>
          <span className="block text-sm text-muted">{t('showPubliclyHint')}</span>
        </span>
      </label>
      {invalid && <Alert>{errors('validation')}</Alert>}
      <ErrorAlert error={save.error} />
      <Button type="submit" busy={save.isPending}>{common('save')}</Button>
    </form>
  );
}

export function CleanerProfilePage() {
  return (
    <>
      <ProfilePage />
      <Query query={useCleanerProfile()} rows={2}>{(profile) => <WorkProfile profile={profile} />}</Query>
    </>
  );
}
