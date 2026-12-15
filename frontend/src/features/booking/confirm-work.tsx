'use client';
import type { BookingDetail } from '@saranjom/shared';
import { BadgeCheck } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Confirm } from '@/components/ui/confirm';
import { ErrorAlert } from '@/components/ui/feedback';
import { useToast } from '@/components/ui/toast';
import { api } from '@/lib/api';
import { useBookingAction } from './use-booking';

/** The customer's sign-off on finished work. */
export function ConfirmWork({ booking }: { booking: BookingDetail }) {
  const t = useTranslations('cust');
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const confirm = useBookingAction(booking.id, async () => {
    await api(`/bookings/${booking.id}/confirm`, { method: 'POST' });
    toast(t('workConfirmed'));
  });
  if (booking.status !== 'completed' || booking.confirmedAt) return null;
  return (
    <div className="card flex flex-wrap items-center justify-between gap-3 !border-gold-400 !bg-gold-50">
      <div className="min-w-0">
        <p className="font-bold text-emerald-900">{t('toConfirm')}</p>
        <p className="text-sm text-muted">{t('confirmWorkText')}</p>
        <ErrorAlert error={confirm.error} />
      </div>
      <Button busy={confirm.isPending} onClick={() => setOpen(true)}><BadgeCheck className="size-4" aria-hidden />{t('confirmWork')}</Button>
      <Confirm open={open} onClose={() => setOpen(false)} title={t('confirmWork')} text={t('confirmWorkText')} action={t('confirmWork')}
        onConfirm={() => { setOpen(false); confirm.mutate(); }} />
    </div>
  );
}
