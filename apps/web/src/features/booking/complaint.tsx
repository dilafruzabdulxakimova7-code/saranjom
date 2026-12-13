'use client';
import { useMutation } from '@tanstack/react-query';
import { complaintSchema } from '@saranjom/shared';
import { useTranslations } from 'next-intl';
import { type FormEvent, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Alert, ErrorAlert } from '@/components/ui/feedback';
import { TextArea, TextField } from '@/components/ui/form';
import { api } from '@/lib/api';

export function Complaint({ bookingId }: { bookingId: string }) {
  const t = useTranslations('booking');
  const common = useTranslations('common');
  const errors = useTranslations('errors');
  const [open, setOpen] = useState(false);
  const [invalid, setInvalid] = useState(false);
  const send = useMutation({ mutationFn: (body: unknown) => api(`/bookings/${bookingId}/complaints`, { method: 'POST', body }) });

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const parsed = complaintSchema.safeParse(Object.fromEntries(new FormData(event.currentTarget)));
    setInvalid(!parsed.success);
    if (parsed.success) send.mutate(parsed.data);
  };

  return (
    <>
      <Button variant="ghost" onClick={() => { send.reset(); setOpen(true); }}>{t('complaintButton')}</Button>
      <Dialog open={open} onClose={() => setOpen(false)} title={t('complaintTitle')}>
        {send.isSuccess ? (
          <Alert tone="success">{t('complaintSent')}</Alert>
        ) : (
          <form onSubmit={submit} noValidate className="space-y-3">
            <TextField label={t('subject')} name="subject" maxLength={120} />
            <TextArea label={t('description')} name="body" maxLength={2000} />
            {invalid && <Alert>{errors('validation')}</Alert>}
            <ErrorAlert error={send.error} />
            <Button type="submit" busy={send.isPending}>{common('save')}</Button>
          </form>
        )}
      </Dialog>
    </>
  );
}
