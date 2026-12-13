'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { CleanerDocument } from '@saranjom/shared';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { ErrorAlert } from '@/components/ui/feedback';
import { TextArea } from '@/components/ui/form';
import { Query } from '@/components/ui/query';
import { useToast } from '@/components/ui/toast';
import { DOC_STATUS, KIND_KEY } from '@/features/documents/documents-panel';
import { api } from '@/lib/api';

function Document({ doc }: { doc: CleanerDocument }) {
  const t = useTranslations('staff');
  const panel = useTranslations('panel');
  const toast = useToast();
  const queryClient = useQueryClient();
  const [note, setNote] = useState(doc.note ?? '');
  const review = useMutation({
    mutationFn: (decision: 'approve' | 'reject') => api(`/admin/documents/${doc.id}/review`, { method: 'POST', body: { decision, note } }),
    onSuccess: async () => {
      await Promise.all([['admin-documents'], ['analytics']].map((queryKey) => queryClient.invalidateQueries({ queryKey })));
      toast(panel('documentReviewed'));
    },
  });
  const alt = t('documentAlt', { kind: t(KIND_KEY[doc.kind]) });
  return (
    <li className="space-y-2 rounded-xl border border-line p-3">
      <a href={doc.url} target="_blank" rel="noreferrer">
        {/* Signed, short-lived storage URL: the Next image optimiser cannot be used. */}
        <img src={doc.url} alt={alt} className="aspect-[4/3] w-full rounded-lg bg-sand object-cover" loading="lazy" />
      </a>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-bold">{t(KIND_KEY[doc.kind])}</span>
        <span className={`chip ${DOC_STATUS[doc.status].tone}`}>{t(DOC_STATUS[doc.status].key)}</span>
      </div>
      <TextArea label={panel('note')} value={note} maxLength={500} rows={2} onChange={(e) => setNote(e.target.value)} />
      <ErrorAlert error={review.error} />
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" disabled={doc.status === 'approved' || review.isPending} onClick={() => review.mutate('approve')}>{panel('approveDocument')}</Button>
        <Button variant="danger" disabled={doc.status === 'rejected' || review.isPending} onClick={() => review.mutate('reject')}>{panel('rejectDocument')}</Button>
      </div>
    </li>
  );
}

/** One person's papers, loaded only when an admin opens them. */
export function DocumentReview({ userId }: { userId: string }) {
  const panel = useTranslations('panel');
  const query = useQuery({ queryKey: ['admin-documents', userId], queryFn: () => api<CleanerDocument[]>(`/admin/documents?userId=${userId}`) });
  return (
    <Query query={query} rows={1}>
      {(items) => items.length === 0 ? <p className="text-sm text-muted">{panel('noDocuments')}</p> : (
        <ul className="grid gap-3 sm:grid-cols-2">{items.map((doc) => <Document key={doc.id} doc={doc} />)}</ul>
      )}
    </Query>
  );
}
