'use client';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { ErrorAlert } from '@/components/ui/feedback';
import { PageHeader } from '@/components/ui/page';
import { Query } from '@/components/ui/query';
import { AreaPicker } from './area-picker';
import { type CleanerProfile, useCleanerProfile, useSaveCleaner } from './use-cleaner';

function Form({ profile }: { profile: CleanerProfile }) {
  const t = useTranslations('staff');
  const menu = useTranslations('menu');
  const common = useTranslations('common');
  const [areaIds, setAreaIds] = useState(profile.areaIds);
  const save = useSaveCleaner(profile, t('areasSaved'));
  return (
    <form className="card space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate({ areaIds }); }}>
      <AreaPicker legend={menu('areas')} value={areaIds} onChange={setAreaIds} />
      <ErrorAlert error={save.error} />
      <Button type="submit" busy={save.isPending} disabled={areaIds.length === 0}>{common('save')}</Button>
    </form>
  );
}

export function Areas() {
  const t = useTranslations('staff');
  const menu = useTranslations('menu');
  return (
    <>
      <PageHeader title={menu('areas')} subtitle={t('areasLead')} />
      <Query query={useCleanerProfile()} rows={1}>{(profile) => <Form profile={profile} />}</Query>
    </>
  );
}
