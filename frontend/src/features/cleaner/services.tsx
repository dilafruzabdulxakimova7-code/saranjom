'use client';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Alert, ErrorAlert } from '@/components/ui/feedback';
import { PageHeader } from '@/components/ui/page';
import { Photo } from '@/components/ui/photo';
import { Query } from '@/components/ui/query';
import { photoFor } from '@/features/services/service-card';
import { useCatalog } from '@/lib/catalog';
import { useLocalized } from '@/lib/format';
import { type CleanerProfile, useCleanerProfile, useSaveCleaner } from './use-cleaner';

function Form({ profile }: { profile: CleanerProfile }) {
  const t = useTranslations('staff');
  const common = useTranslations('common');
  const name = useLocalized();
  const services = useCatalog().data?.services.filter((s) => s.isActive) ?? [];
  const [chosen, setChosen] = useState(profile.serviceIds);
  const save = useSaveCleaner(profile, t('servicesSaved'));
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate({ serviceIds: chosen }); }}>
      {chosen.length === 0 && <Alert tone="info">{t('allServices')}</Alert>}
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {services.map((s) => {
          const on = chosen.includes(s.id);
          return (
            <li key={s.id}>
              <label className={`card flex cursor-pointer items-center gap-3 !p-3 ${on ? '!border-emerald-600 !bg-mint-50' : ''}`}>
                <Photo name={photoFor(s)} alt="" sizes="80px" className="size-16 shrink-0 rounded-xl" />
                <span className="min-w-0 flex-1 font-bold text-emerald-900">{name(s)}</span>
                <input type="checkbox" className="size-5 shrink-0 accent-emerald-800" checked={on}
                  onChange={() => setChosen(on ? chosen.filter((id) => id !== s.id) : [...chosen, s.id])} />
              </label>
            </li>
          );
        })}
      </ul>
      <ErrorAlert error={save.error} />
      <Button type="submit" busy={save.isPending}>{common('save')}</Button>
    </form>
  );
}

export function ServiceTypes() {
  const t = useTranslations('staff');
  const menu = useTranslations('menu');
  return (
    <>
      <PageHeader title={menu('serviceTypes')} subtitle={t('servicesLead')} />
      <Query query={useCleanerProfile()} rows={2}>{(profile) => <Form profile={profile} />}</Query>
    </>
  );
}
