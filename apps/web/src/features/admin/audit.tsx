'use client';
import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { EmptyState } from '@/components/ui/feedback';
import { PageHeader } from '@/components/ui/page';
import { Pager } from '@/components/ui/pager';
import { Query } from '@/components/ui/query';
import { api } from '@/lib/api';
import { useFormat } from '@/lib/format';

interface Entry { id: number; action: string; entity: string; entityId: string | null; meta: Record<string, unknown> | null; createdAt: string; actorName: string | null; totalCount: number }

const show = (value: unknown) => (value !== null && typeof value === 'object' ? JSON.stringify(value) : String(value));

export function Audit() {
  const t = useTranslations('panel');
  const menu = useTranslations('menu');
  const { dateTime } = useFormat();
  const [page, setPage] = useState(1);
  const query = useQuery({ queryKey: ['admin-audit', page], queryFn: () => api<Entry[]>(`/admin/audit?page=${page}`) });
  // An action added later still shows, under its technical name.
  const label = (action: string) => {
    const key = `actionNames.${action.replace('.', '_')}` as Parameters<typeof t>[0];
    return t.has(key) ? t(key) : action;
  };
  return (
    <>
      <PageHeader title={menu('audit')} subtitle={t('auditLead')} />
      <Query query={query}>
        {(items) =>
          items.length === 0 ? <EmptyState title={t('noData')} /> : (
            <ol className="card divide-y divide-line !p-0">
              {items.map((e) => (
                <li key={e.id} className="px-4 py-3">
                  <p className="flex flex-wrap items-baseline justify-between gap-2">
                    <span><strong>{label(e.action)}</strong> <span className="text-sm text-muted">· {e.actorName ?? t('system')}</span></span>
                    <time className="text-sm tabular-nums text-muted">{dateTime(e.createdAt)}</time>
                  </p>
                  {e.meta && Object.keys(e.meta).length > 0 && (
                    <details className="mt-1">
                      <summary className="inline-flex min-h-10 cursor-pointer items-center text-sm font-semibold text-emerald-700">{t('details')}</summary>
                      <dl className="space-y-1 rounded-xl bg-sand p-3 text-xs">
                        {Object.entries(e.meta).map(([key, value]) => (
                          <div key={key} className="flex gap-2"><dt className="shrink-0 font-bold">{key}</dt><dd className="min-w-0 break-all">{show(value)}</dd></div>
                        ))}
                      </dl>
                    </details>
                  )}
                </li>
              ))}
            </ol>
          )
        }
      </Query>
      <Pager page={page} total={query.data?.[0]?.totalCount ?? 0} onPage={setPage} />
    </>
  );
}
