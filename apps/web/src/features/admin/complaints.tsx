'use client';
import { useTranslations } from 'next-intl';
import { type FormEvent, useState } from 'react';
import { Link } from '@/components/link';
import { Button } from '@/components/ui/button';
import { EmptyState, ErrorAlert } from '@/components/ui/feedback';
import { SelectField, TextArea } from '@/components/ui/form';
import { Tabs } from '@/components/ui/tabs';
import { PageHeader } from '@/components/ui/page';
import { Query } from '@/components/ui/query';
import { api } from '@/lib/api';
import { useFormat } from '@/lib/format';
import { useAdminAction, useAdminList } from './use-admin';

interface Complaint { id: string; bookingId: string; bookingNumber: number; authorName: string; subject: string; body: string; status: 'open' | 'in_review' | 'resolved' | 'rejected'; adminResponse: string | null; createdAt: string }
type Resolution = 'in_review' | 'resolved' | 'rejected';

function Reply({ complaint }: { complaint: Complaint }) {
  const t = useTranslations('admin');
  const [status, setStatus] = useState<Resolution>('resolved');
  const [response, setResponse] = useState(complaint.adminResponse ?? '');
  const save = useAdminAction<void>('admin-complaints', () => api(`/admin/complaints/${complaint.id}/resolve`, { method: 'POST', body: { status, response } }));
  return (
    <form className="mt-3 space-y-2 border-t border-line pt-3" onSubmit={(e: FormEvent) => { e.preventDefault(); save.mutate(); }}>
      <TextArea label={t('response')} value={response} maxLength={2000} onChange={(e) => setResponse(e.target.value)} />
      <SelectField label={t('status')} value={status} onChange={(e) => setStatus(e.target.value as Resolution)}>
        <option value="in_review">{t('inReview')}</option>
        <option value="resolved">{t('resolved')}</option>
        <option value="rejected">{t('rejected')}</option>
      </SelectField>
      <ErrorAlert error={save.error} />
      <Button type="submit" busy={save.isPending} disabled={response.trim().length < 2}>{t('send')}</Button>
    </form>
  );
}

export function ComplaintsAdmin() {
  const t = useTranslations('admin');
  const booking = useTranslations('booking');
  const { dateTime } = useFormat();
  const panel = useTranslations('panel');
  const [status, setStatus] = useState<Complaint['status'] | ''>('');
  const query = useAdminList<Complaint[]>('admin-complaints', `/admin/complaints${status && `?status=${status}`}`);
  const label = { open: t('open'), in_review: t('inReview'), resolved: t('resolved'), rejected: t('rejected') };
  return (
    <>
      <PageHeader title={t('complaints')} subtitle={panel('complaintsLead')} />
      <Tabs label={t('status')} value={status} onChange={setStatus}
        items={[{ value: '', label: panel('all') }, { value: 'open', label: label.open }, { value: 'in_review', label: label.in_review }, { value: 'resolved', label: label.resolved }, { value: 'rejected', label: label.rejected }]} />
      <Query query={query}>
        {(items) =>
          items.length === 0 ? <EmptyState title={t('empty')} /> : (
            <ul className="space-y-3">
              {items.map((c) => (
                <li key={c.id} className="card">
                  <div className="flex flex-wrap justify-between gap-2"><h2 className="text-lg">{c.subject}</h2><span className="chip bg-mint-100">{label[c.status]}</span></div>
                  <p className="text-sm text-muted">{c.authorName} · <Link className="underline" href={`/admin/booking/?id=${c.bookingId}`}>{booking('number', { number: c.bookingNumber })}</Link> · {dateTime(c.createdAt)}</p>
                  <p className="mt-2 whitespace-pre-wrap">{c.body}</p>
                  {(c.status === 'open' || c.status === 'in_review') ? <Reply complaint={c} /> : c.adminResponse && <p className="mt-2 text-sm"><strong>{t('response')}:</strong> {c.adminResponse}</p>}
                </li>
              ))}
            </ul>
          )
        }
      </Query>
    </>
  );
}
