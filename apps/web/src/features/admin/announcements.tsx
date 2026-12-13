'use client';
import { useMutation } from '@tanstack/react-query';
import { announcementSchema } from '@saranjom/shared';
import { useTranslations } from 'next-intl';
import { type FormEvent, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Alert, ErrorAlert } from '@/components/ui/feedback';
import { SelectField, TextArea, TextField } from '@/components/ui/form';
import { PageHeader } from '@/components/ui/page';
import { api } from '@/lib/api';

export function Announcements() {
  const t = useTranslations('admin');
  const errors = useTranslations('errors');
  const [invalid, setInvalid] = useState(false);
  const send = useMutation({ mutationFn: (body: unknown) => api<{ recipients: number }>('/admin/announcements', { method: 'POST', body }) });
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const parsed = announcementSchema.safeParse(Object.fromEntries(new FormData(form)));
    setInvalid(!parsed.success);
    if (parsed.success) send.mutate(parsed.data, { onSuccess: () => form.reset() });
  };
  return (
    <>
      <PageHeader title={t('announcements')} />
      <form onSubmit={submit} noValidate className="card max-w-xl space-y-4">
        <SelectField label={t('audience')} name="audience">
          <option value="all">{t('audienceAll')}</option>
          <option value="customers">{t('audienceCustomers')}</option>
          <option value="cleaners">{t('audienceCleaners')}</option>
        </SelectField>
        <TextField label={t('annTitle')} name="title" maxLength={100} />
        <TextArea label={t('annBody')} name="body" maxLength={500} />
        {invalid && <Alert>{errors('validation')}</Alert>}
        <ErrorAlert error={send.error} />
        {send.data && <Alert tone="success">{t('sentTo', { count: send.data.recipients })}</Alert>}
        <Button type="submit" busy={send.isPending}>{t('sendAnnouncement')}</Button>
      </form>
    </>
  );
}
