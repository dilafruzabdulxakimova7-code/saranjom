'use client';
import { useMutation } from '@tanstack/react-query';
import { emailSchema, passwordSchema } from '@saranjom/shared';
import { useTranslations } from 'next-intl';
import { type FormEvent, useState } from 'react';
import { useNavigate } from '@/components/link';
import { Button } from '@/components/ui/button';
import { ErrorAlert } from '@/components/ui/feedback';
import { TextField } from '@/components/ui/form';
import { supabase } from '@/lib/supabase';
import { AuthCard } from './auth-card';
import { OtpStep } from './otp-step';

export function ForgotForm() {
  const t = useTranslations('auth');
  const navigate = useNavigate();
  const [step, setStep] = useState<'email' | 'code' | 'password'>('email');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const sendCode = () => supabase.auth.resetPasswordForEmail(email);

  const request = useMutation({
    mutationFn: async () => {
      if (!emailSchema.safeParse(email).success) throw { code: 'validation' };
      const { error } = await sendCode();
      if (error) throw error;
    },
    onSuccess: () => setStep('code'),
  });
  const save = useMutation({
    mutationFn: async () => {
      if (!passwordSchema.safeParse(password).success) throw { code: 'weak_password' };
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
    },
    onSuccess: () => navigate.replace('/account'),
  });

  return (
    <AuthCard title={t('resetTitle')}>
      {step === 'email' && (
        <form noValidate className="space-y-4" onSubmit={(e: FormEvent) => { e.preventDefault(); request.mutate(); }}>
          <p className="text-muted">{t('resetText')}</p>
          <TextField label={t('email')} type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value.trim())} />
          <ErrorAlert error={request.error} />
          <Button type="submit" className="w-full" busy={request.isPending}>{t('sendCode')}</Button>
        </form>
      )}
      {step === 'code' && <OtpStep email={email} type="recovery" onVerified={() => setStep('password')} onBack={() => setStep('email')} resend={sendCode} />}
      {step === 'password' && (
        <form noValidate className="space-y-4" onSubmit={(e: FormEvent) => { e.preventDefault(); save.mutate(); }}>
          <TextField label={t('newPassword')} type="password" autoComplete="new-password" hint={t('passwordHint')} value={password} onChange={(e) => setPassword(e.target.value)} />
          <ErrorAlert error={save.error} />
          <Button type="submit" className="w-full" busy={save.isPending}>{t('savePassword')}</Button>
        </form>
      )}
    </AuthCard>
  );
}
