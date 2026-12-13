'use client';
import { useMutation } from '@tanstack/react-query';
import { loginSchema } from '@saranjom/shared';
import { useTranslations } from 'next-intl';
import { type FormEvent, useState } from 'react';
import { Link, useNavigate } from '@/components/link';
import { Button } from '@/components/ui/button';
import { Alert, ErrorAlert } from '@/components/ui/feedback';
import { TextField } from '@/components/ui/form';
import { supabase } from '@/lib/supabase';
import { AuthCard } from './auth-card';
import { OtpStep } from './otp-step';
import { useNext } from './use-next';

export function LoginForm() {
  const t = useTranslations('auth');
  const errors = useTranslations('errors');
  const navigate = useNavigate();
  const { next, hasNext, query } = useNext();
  const [unconfirmed, setUnconfirmed] = useState('');
  const [invalid, setInvalid] = useState(false);

  const login = useMutation({
    mutationFn: async (input: { email: string; password: string }) => {
      const { error } = await supabase.auth.signInWithPassword(input);
      // Account exists but the code was never entered: send a new one and finish sign-up.
      if (error?.code === 'email_not_confirmed') {
        await supabase.auth.resend({ type: 'signup', email: input.email });
        setUnconfirmed(input.email);
        return false;
      }
      if (error) throw error;
      return true;
    },
    onSuccess: (signedIn) => signedIn && navigate.replace(next),
  });

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const parsed = loginSchema.safeParse(Object.fromEntries(new FormData(event.currentTarget)));
    setInvalid(!parsed.success);
    if (parsed.success) login.mutate(parsed.data);
  };

  return (
    <AuthCard title={t('loginTitle')}>
      {hasNext && next.startsWith('/book') && <div className="mb-4"><Alert tone="info">{t('loginToContinue')}</Alert></div>}
      {unconfirmed ? (
        <OtpStep email={unconfirmed} type="email" onVerified={() => navigate.replace(next)} onBack={() => { setUnconfirmed(''); login.reset(); }}
          resend={() => supabase.auth.resend({ type: 'signup', email: unconfirmed })} />
      ) : (
        <form onSubmit={submit} noValidate className="space-y-4">
          <TextField label={t('email')} name="email" type="email" autoComplete="email" />
          <TextField label={t('password')} name="password" type="password" autoComplete="current-password" />
          {invalid && <Alert>{errors('validation')}</Alert>}
          <ErrorAlert error={login.error} />
          <Button type="submit" className="w-full" busy={login.isPending}>{t('login')}</Button>
          <p className="text-sm"><Link href="/forgot-password" className="font-semibold text-emerald-800 underline">{t('forgot')}</Link></p>
          <p className="text-sm">{t('noAccount')} <Link href={`/register${query}`} className="font-bold text-emerald-800 underline">{t('register')}</Link></p>
        </form>
      )}
    </AuthCard>
  );
}
