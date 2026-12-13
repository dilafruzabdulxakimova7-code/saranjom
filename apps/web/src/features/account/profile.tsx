'use client';
import { useMutation, useQuery } from '@tanstack/react-query';
import { updateProfileSchema } from '@saranjom/shared';
import { useTranslations } from 'next-intl';
import { type FormEvent, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Alert, ErrorAlert, Loading } from '@/components/ui/feedback';
import { SelectField, TextField } from '@/components/ui/form';
import { PageHeader } from '@/components/ui/page';
import { useAuth } from '@/features/auth/auth-provider';
import { api } from '@/lib/api';
import { AddressBook } from './address-book';

interface Complaint { id: string; bookingNumber: number; subject: string; status: 'open' | 'in_review' | 'resolved' | 'rejected'; adminResponse: string | null }

function MyComplaints() {
  const t = useTranslations('account');
  const admin = useTranslations('admin');
  const booking = useTranslations('booking');
  const items = useQuery({ queryKey: ['complaints'], queryFn: () => api<Complaint[]>('/complaints') }).data;
  if (!items?.length) return null;
  const status = { open: admin('open'), in_review: admin('inReview'), resolved: admin('resolved'), rejected: admin('rejected') };
  return (
    <section className="mt-6">
      <h2 className="mb-3 text-lg">{t('myComplaints')}</h2>
      <ul className="space-y-3">
        {items.map((c) => (
          <li key={c.id} className="card">
            <div className="flex flex-wrap justify-between gap-2"><p className="font-bold">{c.subject}</p><span className="chip bg-mint-100">{status[c.status]}</span></div>
            <p className="text-sm text-muted">{booking('number', { number: c.bookingNumber })}</p>
            {c.adminResponse && <p className="mt-2 text-sm"><strong>{t('response')}:</strong> {c.adminResponse}</p>}
          </li>
        ))}
      </ul>
    </section>
  );
}

export function ProfilePage() {
  const t = useTranslations('account');
  const common = useTranslations('common');
  const errors = useTranslations('errors');
  const { profile, email, refreshProfile } = useAuth();
  const [invalid, setInvalid] = useState<string[]>([]);
  const save = useMutation({ mutationFn: (body: unknown) => api('/me', { method: 'PATCH', body }), onSuccess: () => refreshProfile() });
  if (!profile) return <Loading />;

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const raw = Object.fromEntries(new FormData(event.currentTarget));
    const parsed = updateProfileSchema.safeParse(raw);
    setInvalid(parsed.success ? [] : parsed.error.issues.map((i) => String(i.path[0])));
    if (parsed.success) save.mutate(raw);
  };
  return (
    <>
      <PageHeader title={t('profile')} subtitle={email} />
      <form onSubmit={submit} noValidate className="card space-y-4">
        <TextField label={t('fullName')} name="fullName" defaultValue={profile.full_name} autoComplete="name" error={invalid.includes('fullName') ? errors('validation') : null} />
        <TextField label={t('phone')} name="phone" optional type="tel" defaultValue={profile.phone ?? ''} autoComplete="tel" placeholder="+998 90 123 45 67" error={invalid.includes('phone') ? errors('validation') : null} />
        <SelectField label={t('language')} name="locale" defaultValue={profile.locale}>
          <option value="uz">O‘zbekcha</option>
          <option value="ru">Русский</option>
        </SelectField>
        <ErrorAlert error={save.error} />
        {save.isSuccess && <Alert tone="success">{common('saved')}</Alert>}
        <Button type="submit" busy={save.isPending}>{common('save')}</Button>
      </form>
      <AddressBook />
      <MyComplaints />
    </>
  );
}
