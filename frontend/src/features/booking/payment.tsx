'use client';
import type { BookingDetail } from '@saranjom/shared';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { ErrorAlert } from '@/components/ui/feedback';
import { api } from '@/lib/api';
import { useFormat } from '@/lib/format';
import { useBookingAction } from './use-booking';

/** Test-mode payment only; no real card data is ever asked for. */
export function TestPayment({ booking }: { booking: BookingDetail }) {
  const t = useTranslations('booking');
  const { money } = useFormat();
  const [open, setOpen] = useState(false);
  const pay = useBookingAction<'paid' | 'failed'>(booking.id, async (outcome) => {
    const { paymentId } = await api<{ paymentId: string }>(`/payments/checkout/${booking.id}`, { method: 'POST' });
    await api(`/payments/${paymentId}/simulate`, { method: 'POST', body: { outcome } });
    setOpen(false);
  });
  if (booking.paymentMethod !== 'test_card' || booking.paymentStatus === 'paid' || booking.status === 'cancelled') return null;
  return (
    <>
      <Button variant="gold" onClick={() => setOpen(true)}>{t('payNow')}</Button>
      <Dialog open={open} onClose={() => setOpen(false)} title={t('testTitle')}>
        <p className="mb-4">{t('testText', { amount: money(booking.priceTotal) })}</p>
        <ErrorAlert error={pay.error} />
        <div className="mt-3 flex flex-wrap gap-2">
          <Button busy={pay.isPending} onClick={() => pay.mutate('paid')}>{t('testSuccess')}</Button>
          <Button variant="danger" disabled={pay.isPending} onClick={() => pay.mutate('failed')}>{t('testFail')}</Button>
        </div>
      </Dialog>
    </>
  );
}
