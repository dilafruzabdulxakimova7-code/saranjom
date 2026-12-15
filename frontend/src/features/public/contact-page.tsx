'use client';
import { useMutation } from '@tanstack/react-query';
import { contactMessageSchema } from '@saranjom/shared';
import { Mail, MessageCircle, Phone, Send } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { type FormEvent, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Alert, ErrorAlert } from '@/components/ui/feedback';
import { TextArea, TextField } from '@/components/ui/form';
import { PageHero } from '@/components/ui/page-hero';
import { api } from '@/lib/api';
import { useCatalog } from '@/lib/catalog';

export function ContactPage() {
  const t = useTranslations('contact');
  const pub = useTranslations('pub');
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
  const ways = contact
    ? [
        { Icon: Phone, label: t('phone'), value: contact.phone, href: `tel:${contact.phone.replace(/\s/g, '')}` },
        { Icon: Mail, label: t('email'), value: contact.email, href: `mailto:${contact.email}` },
        ...(contact.telegram ? [{ Icon: Send, label: t('telegram'), value: `@${contact.telegram.replace(/^@/, '')}`, href: `https://t.me/${contact.telegram.replace(/^@/, '')}` }] : []),
      ]
    : [];

  return (
    <>
      <PageHero crumb={t('title')} title={t('title')} lead={t('subtitle')} />
      <div className="container-page section grid gap-8 lg:grid-cols-[1.3fr_0.7fr] lg:gap-12">
        <form onSubmit={submit} noValidate className="panel space-y-4 p-5 sm:p-8">
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label={t('name')} name="name" autoComplete="name" error={error('name')} maxLength={100} />
            <TextField label={t('contact')} name="contact" error={error('contact')} maxLength={120} />
          </div>
          <TextArea label={t('message')} name="message" rows={6} error={error('message')} maxLength={2000} />
          <ErrorAlert error={send.error} />
          {send.isSuccess && <Alert tone="success">{t('sent')}</Alert>}
          <Button type="submit" className="btn-lg w-full sm:w-auto" busy={send.isPending}>{t('send')}</Button>
        </form>
        <aside className="space-y-3">
          <h2 className="text-xl">{pub('contactWays')}</h2>
          {ways.map(({ Icon, label, value, href }) => (
            <a key={label} href={href} rel="noopener noreferrer" className="panel card-link flex items-center gap-4 p-4">
              <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-mint-100 text-emerald-800"><Icon className="size-5" aria-hidden /></span>
              <span className="min-w-0"><span className="block text-sm text-muted">{label}</span><span className="block truncate font-bold text-emerald-900">{value}</span></span>
            </a>
          ))}
          <p className="flex gap-3 rounded-panel bg-gold-50 p-4 text-sm ring-1 ring-gold-200">
            <MessageCircle className="size-5 shrink-0 text-gold-600" aria-hidden />{pub('contactBooked')}
          </p>
        </aside>
      </div>
    </>
  );
}
