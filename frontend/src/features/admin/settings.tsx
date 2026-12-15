'use client';
import { type BookingRulesConfig, type ContactConfig, settingsSchema } from '@saranjom/shared';
import { useTranslations } from 'next-intl';
import { type FormEvent, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Alert, ErrorAlert } from '@/components/ui/feedback';
import { TextField } from '@/components/ui/form';
import { PageHeader } from '@/components/ui/page';
import { Query } from '@/components/ui/query';
import { api } from '@/lib/api';
import { useAdminAction, useAdminList } from './use-admin';

interface Settings { booking: BookingRulesConfig; contact: ContactConfig; commission: { percent: number } }

function SettingsForm({ settings }: { settings: Settings }) {
  const t = useTranslations('admin');
  const contact = useTranslations('contact');
  const common = useTranslations('common');
  const errors = useTranslations('errors');
  const [invalid, setInvalid] = useState(false);
  const save = useAdminAction<object>('admin-settings', (body) => api('/admin/settings', { method: 'PUT', body }));
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const number = (key: string) => Number(data.get(key));
    const body = {
      booking: { minLeadHours: number('minLeadHours'), maxDaysAhead: number('maxDaysAhead'), workStartHour: number('workStartHour'), workEndHour: number('workEndHour'), freeCancelHours: number('freeCancelHours') },
      contact: { phone: String(data.get('phone')), email: String(data.get('email')), telegram: String(data.get('telegram')) },
      commission: { percent: number('percent') },
    };
    const ok = settingsSchema.safeParse(body).success;
    setInvalid(!ok);
    if (ok) save.mutate(body);
  };
  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <fieldset className="card grid gap-3 sm:grid-cols-2">
        <legend className="sr-only">{t('bookingRules')}</legend>
        <h2 className="text-lg sm:col-span-2">{t('bookingRules')}</h2>
        {(['minLeadHours', 'maxDaysAhead', 'workStartHour', 'workEndHour', 'freeCancelHours'] as const).map((key) => (
          <TextField key={key} label={t(key)} name={key} type="number" defaultValue={settings.booking[key]} />
        ))}
      </fieldset>
      <fieldset className="card grid gap-3 sm:grid-cols-2">
        <legend className="sr-only">{t('contactInfo')}</legend>
        <h2 className="text-lg sm:col-span-2">{t('contactInfo')}</h2>
        <TextField label={contact('phone')} name="phone" defaultValue={settings.contact.phone} />
        <TextField label={contact('email')} name="email" type="email" defaultValue={settings.contact.email} />
        <TextField label={contact('telegram')} name="telegram" defaultValue={settings.contact.telegram} />
      </fieldset>
      <fieldset className="card">
        <legend className="sr-only">{t('commissionTitle')}</legend>
        <h2 className="mb-3 text-lg">{t('commissionTitle')}</h2>
        <div className="max-w-xs"><TextField label={t('percent')} name="percent" type="number" min={0} max={90} defaultValue={settings.commission.percent} /></div>
      </fieldset>
      {invalid && <Alert>{errors('validation')}</Alert>}
      <ErrorAlert error={save.error} />
      {save.isSuccess && <Alert tone="success">{common('saved')}</Alert>}
      <Button type="submit" busy={save.isPending}>{common('save')}</Button>
    </form>
  );
}

export function SettingsAdmin() {
  const t = useTranslations('admin');
  const query = useAdminList<Settings>('admin-settings', '/admin/settings');
  return (
    <>
      <PageHeader title={t('settings')} />
      <Query query={query}>{(settings) => <SettingsForm settings={settings} />}</Query>
    </>
  );
}
