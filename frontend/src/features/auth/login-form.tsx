'use client';
import { useMutation } from '@tanstack/react-query';
import { loginSchema } from '@saranjom/shared';
import { useTranslations } from 'next-intl';
import { type FormEvent, useState } from 'react';
import { Link, useNavigate } from '@/components/link';
import { Button } from '@/components/ui/button';
import { Alert, ErrorAlert } from '@/components/ui/feedback';
import { TextField } from '@/components/ui/form';
import { config } from '@/lib/config';
import { supabase } from '@/lib/supabase';
import { AuthCard } from './auth-card';
import { demoAccounts } from './demo';
import { OtpStep } from './otp-step';
import { useNext } from './use-next';

// Spelled out one by one: only literal process.env.NEXT_PUBLIC_* names are put into the build.
const DEMO = demoAccounts({
  enabled: process.env.NEXT_PUBLIC_DEMO_LOGIN,
  supabaseUrl: config.supabaseUrl,
  passwords: {
    customer: process.env.NEXT_PUBLIC_DEMO_CUSTOMER_PASSWORD,
    cleaner: process.env.NEXT_PUBLIC_DEMO_CLEANER_PASSWORD,
    admin: process.env.NEXT_PUBLIC_DEMO_ADMIN_PASSWORD,
  },
});

const LABELS = { customer: 'demoCustomer', cleaner: 'demoCleaner', admin: 'demoAdmin' } as const;

export function LoginForm() {
  const t = useTranslations('auth');
  const errors = useTranslations('errors');
  const navigate = useNavigate();
  const { next, hasNext, query } = useNext();
  const [unconfirmed, setUnconfirmed] = useState('');
  const [invalid, setInvalid] = useState(false);

  const login = useMutation({
    mutationFn: async ({ email, password }: { email: string; password: string; home?: string }) => {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      // Account exists but the code was never entered: send a new one and finish sign-up.
      if (error?.code === 'email_not_confirmed') {
        await supabase.auth.resend({ type: 'signup', email });
        setUnconfirmed(email);
        return false;
      }
      if (error) throw error;
      return true;
    },
    // A demo button opens that role's own cabinet, unless the visitor was on their way somewhere.
    onSuccess: (signedIn, input) => signedIn && navigate.replace(input.home && !hasNext ? input.home : next),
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
      {DEMO.length > 0 && !unconfirmed && (
        <section aria-labelledby="demo-login" className="mt-6 space-y-2 rounded-2xl border border-dashed border-line p-4">
          <h2 id="demo-login" className="text-sm font-extrabold">{t('demoTitle')}</h2>
          <p className="text-xs">{t('demoText')}</p>
          {DEMO.map((account) => (
            <Button key={account.role} variant="outline" className="w-full" disabled={login.isPending}
              busy={login.isPending && login.variables?.email === account.email}
              onClick={() => { setInvalid(false); login.mutate(account); }}>
              {t(LABELS[account.role])}
            </Button>
          ))}
        </section>
      )}
    </AuthCard>
  );
}
