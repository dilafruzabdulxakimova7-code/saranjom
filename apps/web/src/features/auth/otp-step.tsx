'use client';
import { useMutation } from '@tanstack/react-query';
import { otpSchema } from '@saranjom/shared';
import { useTranslations } from 'next-intl';
import { type FormEvent, useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Alert, ErrorAlert } from '@/components/ui/feedback';
import { TextField } from '@/components/ui/form';
import { supabase } from '@/lib/supabase';

const COOLDOWN_SECONDS = 60;

/** Enter the emailed code. Supabase enforces expiry and rate limits; the timer is for the user. */
export function OtpStep({ email, type, onVerified, onBack, resend }: {
  email: string;
  type: 'email' | 'recovery';
  onVerified: () => void;
  onBack: () => void;
  resend: () => Promise<{ error: unknown }>;
}) {
  const t = useTranslations('auth');
  const [code, setCode] = useState('');
  const [seconds, setSeconds] = useState(COOLDOWN_SECONDS);

  useEffect(() => {
    if (seconds <= 0) return;
    const timer = setTimeout(() => setSeconds((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [seconds]);

  const verify = useMutation({
    mutationFn: async () => {
      const token = otpSchema.safeParse(code);
      if (!token.success) throw { code: 'otp_expired' };
      const { error } = await supabase.auth.verifyOtp({ email, token: token.data, type });
      if (error) throw error;
    },
    onSuccess: onVerified,
  });
  const again = useMutation({
    mutationFn: async () => {
      const { error } = await resend();
      if (error) throw error;
    },
    onSuccess: () => setSeconds(COOLDOWN_SECONDS),
  });

  return (
    <form className="space-y-4" noValidate onSubmit={(e: FormEvent) => { e.preventDefault(); verify.mutate(); }}>
      <h2 className="text-xl">{t('otpTitle')}</h2>
      <p className="text-muted">{t('otpText', { email })}</p>
      <TextField label={t('code')} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 10))}
        inputMode="numeric" autoComplete="one-time-code" autoFocus />
      <ErrorAlert error={verify.error ?? again.error} />
      {again.isSuccess && <Alert tone="success">{t('resent')}</Alert>}
      <Button type="submit" className="w-full" busy={verify.isPending} disabled={code.length < 6}>{t('verify')}</Button>
      <div className="flex flex-wrap justify-between gap-2">
        <Button variant="ghost" onClick={onBack}>{t('changeEmail')}</Button>
        <Button variant="ghost" busy={again.isPending} disabled={seconds > 0} onClick={() => again.mutate()}>
          {seconds > 0 ? t('resendIn', { seconds }) : t('resend')}
        </Button>
      </div>
      <p className="text-sm text-muted">{t('otpHint')}</p>
    </form>
  );
}
