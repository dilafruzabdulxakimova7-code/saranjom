'use client';
import type { BookingDetail } from '@saranjom/shared';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { ErrorAlert } from '@/components/ui/feedback';
import { TextArea } from '@/components/ui/form';
import { useToast } from '@/components/ui/toast';
import { api } from '@/lib/api';
import { useBookingAction } from './use-booking';

export function CancelBooking({ booking }: { booking: BookingDetail }) {
  const t = useTranslations('booking');
  const cust = useTranslations('cust');
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const cancel = useBookingAction(booking.id, async () => {
    await api(`/bookings/${booking.id}/cancel`, { method: 'POST', body: { reason } });
    setOpen(false);
    toast(cust('orderCancelled'));
  });
  return (
    <>
      <Button variant="danger" onClick={() => setOpen(true)}>{t('cancel')}</Button>
      <Dialog open={open} onClose={() => setOpen(false)} title={t('cancelTitle')}>
        <div className="space-y-3">
          <TextArea label={t('cancelReason')} optional value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} />
          <ErrorAlert error={cancel.error} />
          <Button variant="danger" busy={cancel.isPending} onClick={() => cancel.mutate()}>{t('confirmCancel')}</Button>
        </div>
      </Dialog>
    </>
  );
}
