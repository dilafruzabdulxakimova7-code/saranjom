'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { type CleanerDocument, DOCUMENT_KINDS, type DocumentKind, type DocumentStatus } from '@saranjom/shared';
import { Upload } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Confirm } from '@/components/ui/confirm';
import { EmptyState, ErrorAlert } from '@/components/ui/feedback';
import { SelectField } from '@/components/ui/form';
import { Query } from '@/components/ui/query';
import { useToast } from '@/components/ui/toast';
import { compressImage } from '@/features/booking/compress';
import { api } from '@/lib/api';
import { useFormat } from '@/lib/format';

export const KIND_KEY = { identity: 'kindIdentity', certificate: 'kindCertificate', other: 'kindOther' } as const;
export const DOC_STATUS: Record<DocumentStatus, { key: 'docPending' | 'docApproved' | 'docRejected'; tone: string }> = {
  pending: { key: 'docPending', tone: 'bg-gold-200 text-gold-700' },
  approved: { key: 'docApproved', tone: 'bg-mint-100 text-emerald-900' },
  rejected: { key: 'docRejected', tone: 'bg-danger-50 text-danger' },
};

/** Upload and follow one's own identity papers; used by applicants and by cleaners. */
export function DocumentsPanel() {
  const t = useTranslations('staff');
  const common = useTranslations('common');
  const { date } = useFormat();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [kind, setKind] = useState<DocumentKind>('identity');
  const [removing, setRemoving] = useState<string | null>(null);
  const query = useQuery({ queryKey: ['documents'], queryFn: () => api<CleanerDocument[]>('/documents') });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['documents'] });
  const upload = useMutation({
    mutationFn: async (file: File) => {
      const form = new FormData();
      form.append('file', await compressImage(file), 'document.jpg');
      return api<{ duplicate: boolean }>(`/documents/${kind}`, { method: 'POST', form });
    },
    onSuccess: ({ duplicate }) => {
      toast(t(duplicate ? 'documentDuplicate' : 'documentUploaded'));
      return refresh();
    },
  });
  const remove = useMutation({
    mutationFn: (id: string) => api(`/documents/${id}`, { method: 'DELETE' }),
    onSuccess: async () => {
      await refresh();
      setRemoving(null);
      toast(t('documentDeleted'));
    },
  });

  return (
    <div className="space-y-4">
      <div className="card grid items-end gap-3 sm:grid-cols-[minmax(0,16rem)_auto]">
        <SelectField label={t('documentKind')} value={kind} onChange={(e) => setKind(e.target.value as DocumentKind)}>
          {DOCUMENT_KINDS.map((k) => <option key={k} value={k}>{t(KIND_KEY[k])}</option>)}
        </SelectField>
        <label className={`btn btn-primary !min-h-12 cursor-pointer focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-gold-600 ${upload.isPending ? 'pointer-events-none opacity-55' : ''}`}>
          <Upload className="size-4" aria-hidden />{upload.isPending ? common('loading') : t('uploadDocument')}
          <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={upload.isPending}
            onChange={(e) => { const file = e.target.files?.[0]; if (file) upload.mutate(file); e.target.value = ''; }} />
        </label>
        <p className="text-sm text-muted sm:col-span-2">{t('documentHint')}</p>
        <div className="sm:col-span-2"><ErrorAlert error={upload.error} /></div>
      </div>
      <Query query={query} rows={1}>
        {(items) =>
          items.length === 0 ? <EmptyState title={t('noDocuments')} /> : (
            <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {items.map((d) => (
                <li key={d.id} className="card flex flex-col gap-2 !p-3">
                  <a href={d.url} target="_blank" rel="noreferrer">
                    {/* Signed, short-lived storage URL: the Next image optimiser cannot be used. */}
                    <img src={d.url} alt={t('documentAlt', { kind: t(KIND_KEY[d.kind]) })} className="aspect-[4/3] w-full rounded-xl bg-sand object-cover" loading="lazy" />
                  </a>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold">{t(KIND_KEY[d.kind])}</span>
                    <span className={`chip ${DOC_STATUS[d.status].tone}`}>{t(DOC_STATUS[d.status].key)}</span>
                  </div>
                  <time className="text-xs text-muted">{date(d.createdAt)}</time>
                  {d.note && <p className="text-sm"><strong>{t('reviewNote')}:</strong> {d.note}</p>}
                  {d.status === 'pending' && <Button variant="danger" className="mt-auto" onClick={() => { remove.reset(); setRemoving(d.id); }}>{common('delete')}</Button>}
                </li>
              ))}
            </ul>
          )
        }
      </Query>
      <Confirm open={removing !== null} onClose={() => setRemoving(null)} title={t('deleteDocument')} action={common('delete')} danger busy={remove.isPending} onConfirm={() => remove.mutate(removing!)}>
        <div className="mb-3"><ErrorAlert error={remove.error} /></div>
      </Confirm>
    </div>
  );
}
