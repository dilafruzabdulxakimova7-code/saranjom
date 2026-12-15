'use client';
import type { BookingDetail } from '@saranjom/shared';
import { Check, Play, Sparkles } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useNavigate } from '@/components/link';
import { Button } from '@/components/ui/button';
import { Confirm } from '@/components/ui/confirm';
import { Alert, ErrorAlert } from '@/components/ui/feedback';
import { TextArea } from '@/components/ui/form';
import { api } from '@/lib/api';
import { useBookingAction } from './use-booking';

/** What the cleaner can do next with this job, and what is still missing for it. */
export function CleanerActions({ booking }: { booking: BookingDetail }) {
  const t = useTranslations('cleaner');
  const staff = useTranslations('staff');
  const navigate = useNavigate();
  const [dialog, setDialog] = useState<'release' | 'complete' | null>(null);
  const [report, setReport] = useState('');
  const act = useBookingAction<'accept' | 'release' | 'start' | 'complete'>(booking.id, async (action) => {
    await api(`/cleaner/jobs/${booking.id}/${action}`, { method: 'POST', ...(action === 'complete' && { body: { report } }) });
    setDialog(null);
    // After giving a job back this cleaner may no longer see it.
    if (action === 'release') navigate.replace('/cleaner/jobs');
  });
  const has = (kind: 'before' | 'after') => booking.photos.some((p) => p.kind === kind);
  const { status } = booking;
  if (status === 'completed' || status === 'cancelled') return null;
  const unticked = booking.checklist.filter((task) => !task.done).length;

  return (
    <div className="card space-y-3">
      {status === 'accepted' && !has('before') && <Alert tone="info">{t('needBefore')}</Alert>}
      {status === 'in_progress' && !has('after') && <Alert tone="info">{t('needAfter')}</Alert>}
      <ErrorAlert error={act.error} />
      <div className="flex flex-wrap gap-2">
        {status === 'pending' && <Button busy={act.isPending} onClick={() => act.mutate('accept')}><Check className="size-4" aria-hidden />{t('accept')}</Button>}
        {status === 'pending' && <Button variant="danger" disabled={act.isPending} onClick={() => act.mutate('release')}>{t('reject')}</Button>}
        {status === 'accepted' && <Button busy={act.isPending} disabled={!has('before')} onClick={() => act.mutate('start')}><Play className="size-4" aria-hidden />{t('start')}</Button>}
        {status === 'accepted' && <Button variant="danger" disabled={act.isPending} onClick={() => setDialog('release')}>{t('release')}</Button>}
        {status === 'in_progress' && <Button disabled={!has('after') || act.isPending} onClick={() => setDialog('complete')}><Sparkles className="size-4" aria-hidden />{t('complete')}</Button>}
      </div>
      <Confirm open={dialog === 'release'} onClose={() => setDialog(null)} title={t('releaseTitle')} text={t('releaseText')} action={t('release')} danger
        busy={act.isPending} onConfirm={() => act.mutate('release')} />
      <Confirm open={dialog === 'complete'} onClose={() => setDialog(null)} title={t('complete')} text={staff('completeText')} action={t('complete')}
        busy={act.isPending} onConfirm={() => act.mutate('complete')}>
        <div className="mb-4 space-y-3">
          {unticked > 0 && <Alert tone="info">{staff('unticked', { count: unticked })}</Alert>}
          <TextArea label={staff('report')} optional value={report} maxLength={1000} onChange={(e) => setReport(e.target.value)} />
          <ErrorAlert error={act.error} />
        </div>
      </Confirm>
    </div>
  );
}
