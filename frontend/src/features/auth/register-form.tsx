'use client';
import { useMutation } from '@tanstack/react-query';
import { registerSchema } from '@saranjom/shared';
import { useLocale, useTranslations } from 'next-intl';
import { type FormEvent, useState } from 'react';
import { Link, useNavigate } from '@/components/link';
import { Button } from '@/components/ui/button';
import { Alert, ErrorAlert } from '@/components/ui/feedback';
import { TextField } from '@/components/ui/form';
import { supabase } from '@/lib/supabase';
import { AuthCard } from './auth-card';
import { OtpStep } from './otp-step';
import { isAlreadyRegistered } from './sign-up';
import { useNext } from './use-next';

export function RegisterForm() {
  const t = useTranslations('auth');
  const errors = useTranslations('errors');
  const locale = useLocale();
  const navigate = useNavigate();
  const { next, hasNext, query } = useNext();
  const [email, setEmail] = useState('');
  const [invalid, setInvalid] = useState<string[]>([]);

  const register = useMutation({
    mutationFn: async (input: { fullName: string; email: string; password: string }) => {
      const { error } = await supabase.auth.signUp({
        email: input.email,
        password: input.password,
        options: { data: { full_name: input.fullName, locale } },
      });
      if (error && !isAlreadyRegistered(error)) throw error;
      return input.email;
    },
    onSuccess: setEmail,
  });

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const parsed = registerSchema.safeParse(Object.fromEntries(new FormData(event.currentTarget)));
    setInvalid(parsed.success ? [] : parsed.error.issues.map((i) => String(i.path[0])));
    if (parsed.success) register.mutate(parsed.data);
  };
  const error = (field: string) => (invalid.includes(field) ? errors(field === 'password' ? 'weak_password' : 'validation') : null);

  return (
    <AuthCard title={t('registerTitle')}>
      {hasNext && next.startsWith('/book') && <div className="mb-4"><Alert tone="info">{t('loginToContinue')}</Alert></div>}
      {email ? (
        <OtpStep email={email} type="email" onVerified={() => navigate.replace(next)} onBack={() => { setEmail(''); register.reset(); }}
          resend={() => supabase.auth.resend({ type: 'signup', email })} />
      ) : (
        <form onSubmit={submit} noValidate className="space-y-4">
          <TextField label={t('fullName')} name="fullName" autoComplete="name" error={error('fullName')} />
          <TextField label={t('email')} name="email" type="email" autoComplete="email" error={error('email')} />
          <TextField label={t('password')} name="password" type="password" autoComplete="new-password" hint={t('passwordHint')} error={error('password')} />
          <ErrorAlert error={register.error} />
          <Button type="submit" className="w-full" busy={register.isPending}>{t('register')}</Button>
          <p className="text-sm text-muted">{t('agree')}</p>
          <p className="text-sm">{t('haveAccount')} <Link href={`/login${query}`} className="font-bold text-emerald-800 underline">{t('login')}</Link></p>
        </form>
      )}
    </AuthCard>
  );
}
