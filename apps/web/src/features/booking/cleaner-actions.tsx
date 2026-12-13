'use client';
import type { BookingDetail } from '@saranjom/shared';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useNavigate } from '@/components/link';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Alert, ErrorAlert } from '@/components/ui/feedback';
import { api } from '@/lib/api';
import { useBookingAction } from './use-booking';

export function CleanerActions({ booking }: { booking: BookingDetail }) {
  const t = useTranslations('cleaner');
  const common = useTranslations('common');
  const navigate = useNavigate();
  const [confirm, setConfirm] = useState(false);
  const act = useBookingAction<'accept' | 'release' | 'start' | 'complete'>(booking.id, async (action) => {
    await api(`/cleaner/jobs/${booking.id}/${action}`, { method: 'POST' });
    // After giving a job back this cleaner may no longer see it.
    if (action === 'release') navigate.replace('/cleaner');
  });
  const has = (kind: 'before' | 'after') => booking.photos.some((p) => p.kind === kind);
  const { status } = booking;
  if (status === 'completed' || status === 'cancelled') return null;

  return (
    <div className="card space-y-3">
      {status === 'accepted' && !has('before') && <Alert tone="info">{t('needBefore')}</Alert>}
      {status === 'in_progress' && !has('after') && <Alert tone="info">{t('needAfter')}</Alert>}
      <ErrorAlert error={act.error} />
      <div className="flex flex-wrap gap-2">
        {status === 'pending' && <Button busy={act.isPending} onClick={() => act.mutate('accept')}>{t('accept')}</Button>}
        {status === 'pending' && <Button variant="danger" disabled={act.isPending} onClick={() => act.mutate('release')}>{t('reject')}</Button>}
        {status === 'accepted' && <Button busy={act.isPending} disabled={!has('before')} onClick={() => act.mutate('start')}>{t('start')}</Button>}
        {status === 'accepted' && <Button variant="danger" disabled={act.isPending} onClick={() => setConfirm(true)}>{t('release')}</Button>}
        {status === 'in_progress' && <Button busy={act.isPending} disabled={!has('after')} onClick={() => act.mutate('complete')}>{t('complete')}</Button>}
      </div>
      <Dialog open={confirm} onClose={() => setConfirm(false)} title={t('releaseTitle')}>
        <p className="mb-4">{t('releaseText')}</p>
        <div className="flex gap-2">
          <Button variant="danger" onClick={() => { setConfirm(false); act.mutate('release'); }}>{t('release')}</Button>
          <Button variant="outline" onClick={() => setConfirm(false)}>{common('back')}</Button>
        </div>
      </Dialog>
    </div>
  );
}
