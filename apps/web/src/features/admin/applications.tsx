'use client';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { EmptyState, ErrorAlert } from '@/components/ui/feedback';
import { SelectField, TextArea } from '@/components/ui/form';
import { PageHeader } from '@/components/ui/page';
import { Query } from '@/components/ui/query';
import { api } from '@/lib/api';
import { useCatalog } from '@/lib/catalog';
import { useFormat, useLocalized } from '@/lib/format';
import { useAdminAction, useAdminList } from './use-admin';

interface Application { id: string; fullName: string; email: string; phone: string; experienceYears: number; about: string; areaIds: string[]; status: string; rejectReason: string | null; createdAt: string }

export function Applications() {
  const t = useTranslations('admin');
  const apply = useTranslations('apply');
  const common = useTranslations('common');
  const name = useLocalized();
  const { date } = useFormat();
  const areas = useCatalog().data?.areas ?? [];
  const [status, setStatus] = useState('pending');
  const [rejecting, setRejecting] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const query = useAdminList<Application[]>('admin-applications', `/admin/applications?status=${status}`);
  const review = useAdminAction<{ id: string; decision: 'approve' | 'reject'; reason?: string }>('admin-applications', ({ id, ...body }) =>
    api(`/admin/applications/${id}/review`, { method: 'POST', body }),
  );
  return (
    <>
      <PageHeader title={t('applications')} />
      <div className="mb-4 max-w-xs">
        <SelectField label={t('status')} value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="pending">{t('open')}</option>
          <option value="approved">{t('approve')}</option>
          <option value="rejected">{t('reject')}</option>
        </SelectField>
      </div>
      <ErrorAlert error={review.error} />
      <Query query={query}>
        {(items) =>
          items.length === 0 ? <EmptyState title={t('empty')} /> : (
            <ul className="space-y-3">
              {items.map((a) => (
                <li key={a.id} className="card space-y-2">
                  <div className="flex flex-wrap justify-between gap-2"><h2 className="text-lg">{a.fullName}</h2><time className="text-sm text-muted">{date(a.createdAt)}</time></div>
                  <p className="break-all text-sm text-muted">{a.email} · {a.phone}</p>
                  <p className="text-sm">{apply('experience')}: {a.experienceYears}</p>
                  <p>{a.about}</p>
                  <p className="text-sm">{areas.filter((area) => a.areaIds.includes(area.id)).map((area) => name(area)).join(', ')}</p>
                  {a.rejectReason && <p className="text-sm text-danger">{a.rejectReason}</p>}
                  {a.status === 'pending' && (
                    <div className="flex gap-2">
                      <Button busy={review.isPending} onClick={() => review.mutate({ id: a.id, decision: 'approve' })}>{t('approve')}</Button>
                      <Button variant="danger" onClick={() => { setReason(''); setRejecting(a.id); }}>{t('reject')}</Button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )
        }
      </Query>
      <Dialog open={!!rejecting} onClose={() => setRejecting(null)} title={t('reject')}>
        <div className="space-y-3">
          <TextArea label={t('rejectReason')} value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} />
          <div className="flex gap-2">
            <Button variant="danger" onClick={() => { review.mutate({ id: rejecting!, decision: 'reject', reason }); setRejecting(null); }}>{t('reject')}</Button>
            <Button variant="outline" onClick={() => setRejecting(null)}>{common('cancel')}</Button>
          </div>
        </div>
      </Dialog>
    </>
  );
}
