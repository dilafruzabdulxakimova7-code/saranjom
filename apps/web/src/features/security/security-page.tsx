'use client';
import { useMutation } from '@tanstack/react-query';
import { passwordSchema } from '@saranjom/shared';
import { useTranslations } from 'next-intl';
import { type FormEvent, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Confirm } from '@/components/ui/confirm';
import { ErrorAlert } from '@/components/ui/feedback';
import { TextField } from '@/components/ui/form';
import { PageHeader } from '@/components/ui/page';
import { useToast } from '@/components/ui/toast';
import { useAuth } from '@/features/auth/auth-provider';
import { supabase } from '@/lib/supabase';

function PasswordForm() {
  const t = useTranslations('cab');
  const auth = useTranslations('auth');
  const errors = useTranslations('errors');
  const toast = useToast();
  const { email } = useAuth();
  const [invalid, setInvalid] = useState<{ current?: string; next?: string; repeat?: string }>({});
  const change = useMutation({
    mutationFn: async (input: { current: string; next: string }) => {
      // Proves the person at the keyboard knows the password, not only that a session is open.
      const check = await supabase.auth.signInWithPassword({ email, password: input.current });
      if (check.error) {
        if (check.error.code !== 'invalid_credentials') throw check.error;
        setInvalid({ current: t('wrongCurrent') });
        return false;
      }
      const { error } = await supabase.auth.updateUser({ password: input.next });
      if (error) throw error;
      return true;
    },
  });

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const [current, next, repeat] = ['current', 'next', 'repeat'].map((key) => String(data.get(key) ?? ''));
    const problems = {
      current: current ? undefined : errors('validation'),
      next: passwordSchema.safeParse(next).success ? undefined : errors('weak_password'),
      repeat: next === repeat ? undefined : t('mismatch'),
    };
    setInvalid(problems);
    if (Object.values(problems).some(Boolean)) return;
    change.mutate({ current: current!, next: next! }, { onSuccess: (done) => { if (done) { form.reset(); toast(t('passwordChanged')); } } });
  };

  return (
    <form onSubmit={submit} noValidate className="card space-y-4">
      <h2 className="text-lg">{t('changePassword')}</h2>
      <input type="email" name="username" autoComplete="username" value={email} readOnly hidden />
      <TextField label={t('currentPassword')} name="current" type="password" autoComplete="current-password" error={invalid.current} />
      <TextField label={t('newPassword')} name="next" type="password" autoComplete="new-password" hint={auth('passwordHint')} error={invalid.next} />
      <TextField label={t('repeatPassword')} name="repeat" type="password" autoComplete="new-password" error={invalid.repeat} />
      <ErrorAlert error={change.error} />
      <Button type="submit" busy={change.isPending}>{t('changePassword')}</Button>
    </form>
  );
}

function Sessions() {
  const t = useTranslations('cab');
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const signOut = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.auth.signOut({ scope: 'others' });
      if (error) throw error;
    },
    onSuccess: () => toast(t('signedOutOthers')),
  });
  return (
    <section className="card space-y-3">
      <h2 className="text-lg">{t('sessionsTitle')}</h2>
      <p className="text-sm text-muted">{t('sessionsText')}</p>
      <ErrorAlert error={signOut.error} />
      <Button variant="outline" busy={signOut.isPending} onClick={() => setOpen(true)}>{t('signOutOthers')}</Button>
      <Confirm open={open} onClose={() => setOpen(false)} title={t('sessionsTitle')} text={t('sessionsText')} action={t('signOutOthers')}
        onConfirm={() => { setOpen(false); signOut.mutate(); }} />
    </section>
  );
}

export function SecurityPage() {
  const t = useTranslations('cab');
  const { email } = useAuth();
  return (
    <>
      <PageHeader title={t('securityTitle')} subtitle={`${t('loginEmail')}: ${email}`} />
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <PasswordForm />
        <Sessions />
      </div>
    </>
  );
}
