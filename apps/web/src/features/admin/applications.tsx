'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FileText } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Confirm } from '@/components/ui/confirm';
import { EmptyState, ErrorAlert } from '@/components/ui/feedback';
import { TextArea } from '@/components/ui/form';
import { PageHeader } from '@/components/ui/page';
import { Query } from '@/components/ui/query';
import { Tabs } from '@/components/ui/tabs';
import { useToast } from '@/components/ui/toast';
import { api } from '@/lib/api';
import { useCatalog } from '@/lib/catalog';
import { useFormat, useLocalized } from '@/lib/format';
import { DocumentReview } from './document-review';

interface Application { id: string; userId: string; fullName: string; email: string; phone: string; experienceYears: number; about: string; areaIds: string[]; status: 'pending' | 'approved' | 'rejected'; rejectReason: string | null; createdAt: string }
type Decision = { app: Application; decision: 'approve' | 'reject' };

export function Applications() {
  const t = useTranslations('admin');
  const panel = useTranslations('panel');
  const menu = useTranslations('menu');
  const apply = useTranslations('apply');
  const name = useLocalized();
  const { date } = useFormat();
  const toast = useToast();
  const queryClient = useQueryClient();
  const areas = useCatalog().data?.areas ?? [];
  const [status, setStatus] = useState<Application['status']>('pending');
  const [decision, setDecision] = useState<Decision | null>(null);
  const [reason, setReason] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const query = useQuery({ queryKey: ['admin-applications', status], queryFn: () => api<Application[]>(`/admin/applications?status=${status}`) });
  const review = useMutation({
    mutationFn: ({ app, decision: choice }: Decision) =>
      api(`/admin/applications/${app.id}/review`, { method: 'POST', body: { decision: choice, ...(choice === 'reject' && { reason }) } }),
    onSuccess: async () => {
      await Promise.all([['admin-applications'], ['analytics']].map((queryKey) => queryClient.invalidateQueries({ queryKey })));
      setDecision(null);
      toast(panel('applicationSaved'));
    },
  });
  const ask = (app: Application, choice: Decision['decision']) => {
    review.reset();
    setReason('');
    setDecision({ app, decision: choice });
  };

  return (
    <>
      <PageHeader title={menu('applications')} subtitle={panel('applicationsLead')} />
      <Tabs label={panel('status')} value={status} onChange={setStatus}
        items={[{ value: 'pending', label: panel('pendingTab') }, { value: 'approved', label: panel('approvedTab') }, { value: 'rejected', label: panel('rejectedTab') }]} />
      <Query query={query}>
        {(items) =>
          items.length === 0 ? <EmptyState title={panel('noData')} /> : (
            <ul className="grid items-start gap-4 xl:grid-cols-2">
              {items.map((a) => (
                <li key={a.id} className="card space-y-2">
                  <div className="flex flex-wrap items-baseline justify-between gap-2"><h2 className="text-lg">{a.fullName}</h2><time className="text-sm text-muted">{date(a.createdAt)}</time></div>
                  <p className="break-all text-sm text-muted">{a.email} · {a.phone}</p>
                  <p className="text-sm">{apply('experience')}: {a.experienceYears}</p>
                  <p className="break-words">{a.about}</p>
                  <ul className="flex flex-wrap gap-1.5">{areas.filter((area) => a.areaIds.includes(area.id)).map((area) => <li key={area.id} className="chip bg-mint-100">{name(area)}</li>)}</ul>
                  {a.rejectReason && <p className="text-sm text-danger">{a.rejectReason}</p>}
                  <Button variant="ghost" aria-expanded={open === a.id} onClick={() => setOpen(open === a.id ? null : a.id)}><FileText className="size-4" aria-hidden />{menu('documents')}</Button>
                  {open === a.id && <DocumentReview userId={a.userId} />}
                  {a.status === 'pending' && (
                    <div className="flex flex-wrap gap-2 border-t border-line pt-3">
                      <Button onClick={() => ask(a, 'approve')}>{t('approve')}</Button>
                      <Button variant="danger" onClick={() => ask(a, 'reject')}>{t('reject')}</Button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )
        }
      </Query>
      <Confirm open={decision !== null} onClose={() => setDecision(null)} danger={decision?.decision === 'reject'} busy={review.isPending}
        title={decision?.decision === 'approve' ? panel('approveTitle', { name: decision.app.fullName }) : t('reject')}
        text={decision?.decision === 'approve' ? panel('approveText') : undefined}
        action={decision?.decision === 'approve' ? t('approve') : t('reject')}
        onConfirm={() => review.mutate(decision!)}>
        <div className="mb-4 space-y-3">
          {decision?.decision === 'reject' && <TextArea label={t('rejectReason')} value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} />}
          <ErrorAlert error={review.error} />
        </div>
      </Confirm>
    </>
  );
}
