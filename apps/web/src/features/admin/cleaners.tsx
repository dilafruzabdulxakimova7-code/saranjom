'use client';
import { useQuery } from '@tanstack/react-query';
import type { AdminCleaner } from '@saranjom/shared';
import { FileText } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/feedback';
import { TextField } from '@/components/ui/form';
import { PageHeader } from '@/components/ui/page';
import { Pager } from '@/components/ui/pager';
import { Query } from '@/components/ui/query';
import { api } from '@/lib/api';
import { useFormat, useLocalized } from '@/lib/format';
import { DocumentReview } from './document-review';
import { useBlockChange, useUserChange } from './users';

type Row = AdminCleaner & { totalCount: number };

export function Cleaners() {
  const t = useTranslations('admin');
  const panel = useTranslations('panel');
  const menu = useTranslations('menu');
  const name = useLocalized();
  const { money } = useFormat();
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [papers, setPapers] = useState<Row | null>(null);
  const params = new URLSearchParams({ page: String(page), ...(q.trim() && { q: q.trim() }) });
  const query = useQuery({ queryKey: ['admin-cleaners', params.toString()], queryFn: () => api<Row[]>(`/admin/cleaners?${params}`), placeholderData: (previous) => previous });
  const { ask, dialog } = useUserChange(['admin-cleaners', 'analytics']);
  const block = useBlockChange();

  return (
    <>
      <PageHeader title={menu('cleaners')} subtitle={panel('cleanersLead')} />
      <div className="mb-4 max-w-md">
        <TextField label={panel('searchCleaners')} type="search" value={q} maxLength={100} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
      </div>
      <Query query={query}>
        {(items) =>
          items.length === 0 ? <EmptyState title={panel('noData')} /> : (
            <ul className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
              {items.map((c) => (
                <li key={c.id} className="card flex flex-col gap-3">
                  <div className="flex items-start justify-between gap-2">
                    <Avatar name={c.fullName} />
                    <div className="min-w-0 flex-1">
                      <h2 className="text-lg">{c.fullName}</h2>
                      <p className="break-all text-sm text-muted">{c.email}{c.phone && ` · ${c.phone}`}</p>
                    </div>
                    <span className="shrink-0 font-extrabold tabular-nums text-emerald-900">★ {c.ratingCount ? c.ratingAvg : '—'}</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {c.isBlocked ? <span className="chip bg-danger-50 text-danger">{t('blocked')}</span>
                      : <span className={`chip ${c.isAvailable ? 'bg-mint-100 text-emerald-900' : 'bg-gold-200 text-gold-700'}`}>{panel(c.isAvailable ? 'available' : 'unavailable')}</span>}
                    {c.showPublicly && <span className="chip bg-info-50 text-info-700">{panel('onSite')}</span>}
                    <span className="chip bg-sand">{panel('experience', { years: c.experienceYears })}</span>
                  </div>
                  <dl className="grid grid-cols-2 gap-2 text-sm">
                    <div><dt className="text-muted">{panel('jobs')}</dt><dd className="font-bold tabular-nums">{c.activeJobs} / {c.completedJobs}</dd></div>
                    <div><dt className="text-muted">{panel('earned')}</dt><dd className="font-bold tabular-nums">{money(c.earned)}</dd></div>
                  </dl>
                  <p className="text-sm text-muted">{c.areas.map((a) => name(a)).join(', ') || '—'}</p>
                  <div className="mt-auto flex flex-wrap gap-2 border-t border-line pt-3">
                    <Button variant="outline" onClick={() => setPapers(c)}><FileText className="size-4" aria-hidden />{panel('documents')}</Button>
                    <Button variant={c.isBlocked ? 'outline' : 'danger'} onClick={() => ask(block(c))}>{c.isBlocked ? t('unblock') : t('block')}</Button>
                  </div>
                </li>
              ))}
            </ul>
          )
        }
      </Query>
      <Pager page={page} total={query.data?.[0]?.totalCount ?? 0} onPage={setPage} />
      <Dialog open={papers !== null} onClose={() => setPapers(null)} title={`${panel('documents')}: ${papers?.fullName ?? ''}`}>
        {papers && <DocumentReview userId={papers.id} />}
      </Dialog>
      {dialog}
    </>
  );
}
