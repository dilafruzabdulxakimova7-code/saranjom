'use client';
import { useMutation } from '@tanstack/react-query';
import { contactMessageSchema } from '@saranjom/shared';
import { useTranslations } from 'next-intl';
import { type FormEvent, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Alert, ErrorAlert } from '@/components/ui/feedback';
import { TextArea, TextField } from '@/components/ui/form';
import { PageHeader } from '@/components/ui/page';
import { api } from '@/lib/api';
import { useCatalog } from '@/lib/catalog';

export function ContactPage() {
  const t = useTranslations('contact');
  const errors = useTranslations('errors');
  const contact = useCatalog().data?.contact;
  const [invalid, setInvalid] = useState<string[]>([]);
  const send = useMutation({ mutationFn: (body: unknown) => api('/contact', { method: 'POST', body, anonymous: true }) });

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const parsed = contactMessageSchema.safeParse(Object.fromEntries(new FormData(form)));
    setInvalid(parsed.success ? [] : parsed.error.issues.map((i) => String(i.path[0])));
    if (parsed.success) send.mutate(parsed.data, { onSuccess: () => form.reset() });
  };
  const error = (field: string) => (invalid.includes(field) ? errors('validation') : null);

  return (
    <>
      <PageHeader title={t('title')} subtitle={t('subtitle')} />
      <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <form onSubmit={submit} noValidate className="card space-y-4">
          <TextField label={t('name')} name="name" autoComplete="name" error={error('name')} maxLength={100} />
          <TextField label={t('contact')} name="contact" error={error('contact')} maxLength={120} />
          <TextArea label={t('message')} name="message" error={error('message')} maxLength={2000} />
          <ErrorAlert error={send.error} />
          {send.isSuccess && <Alert tone="success">{t('sent')}</Alert>}
          <Button type="submit" busy={send.isPending}>{t('send')}</Button>
        </form>
        {contact && (
          <dl className="card h-fit space-y-3">
            <div><dt className="text-sm text-muted">{t('phone')}</dt><dd className="font-bold">{contact.phone}</dd></div>
            <div><dt className="text-sm text-muted">{t('email')}</dt><dd className="font-bold">{contact.email}</dd></div>
            {contact.telegram && <div><dt className="text-sm text-muted">{t('telegram')}</dt><dd className="font-bold">@{contact.telegram.replace(/^@/, '')}</dd></div>}
          </dl>
        )}
      </div>
    </>
  );
}
