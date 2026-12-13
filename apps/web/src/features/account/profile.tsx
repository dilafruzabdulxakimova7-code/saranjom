'use client';
import { useMutation } from '@tanstack/react-query';
import { updateProfileSchema } from '@saranjom/shared';
import { useTranslations } from 'next-intl';
import { type FormEvent, useState } from 'react';
import { Button } from '@/components/ui/button';
import { ErrorAlert, Loading } from '@/components/ui/feedback';
import { SelectField, TextField } from '@/components/ui/form';
import { PageHeader } from '@/components/ui/page';
import { useToast } from '@/components/ui/toast';
import { useAuth } from '@/features/auth/auth-provider';
import { api } from '@/lib/api';

export function ProfilePage() {
  const t = useTranslations('account');
  const cab = useTranslations('cab');
  const cust = useTranslations('cust');
  const auth = useTranslations('auth');
  const common = useTranslations('common');
  const errors = useTranslations('errors');
  const toast = useToast();
  const { profile, email, refreshProfile } = useAuth();
  const [invalid, setInvalid] = useState<string[]>([]);
  const save = useMutation({
    mutationFn: (body: unknown) => api('/me', { method: 'PATCH', body }),
    onSuccess: async () => {
      await refreshProfile();
      toast(cab('profileSaved'));
    },
  });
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
      <PageHeader title={t('profile')} subtitle={profile.role === 'customer' ? cust('profileLead') : undefined} />
      <form onSubmit={submit} noValidate className="card grid max-w-2xl gap-4 sm:grid-cols-2">
        {/* The address is the sign-in name; it cannot be changed here. */}
        <p className="sm:col-span-2">
          <span className="label block">{auth('email')}</span>
          <span className="break-all font-semibold">{email}</span>
        </p>
        <div className="sm:col-span-2">
          <TextField label={t('fullName')} name="fullName" defaultValue={profile.full_name} autoComplete="name" error={invalid.includes('fullName') ? errors('validation') : null} />
        </div>
        <TextField label={t('phone')} name="phone" optional type="tel" defaultValue={profile.phone ?? ''} autoComplete="tel" placeholder="+998 90 123 45 67" error={invalid.includes('phone') ? errors('validation') : null} />
        <SelectField label={t('language')} name="locale" defaultValue={profile.locale}>
          <option value="uz">O‘zbekcha</option>
          <option value="ru">Русский</option>
        </SelectField>
        <div className="space-y-3 sm:col-span-2">
          <ErrorAlert error={save.error} />
          <Button type="submit" busy={save.isPending}>{common('save')}</Button>
        </div>
      </form>
    </>
  );
}
