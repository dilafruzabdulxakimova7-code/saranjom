'use client';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/feedback';
import { PageHeader } from '@/components/ui/page';
import { Query } from '@/components/ui/query';
import { useFormat } from '@/lib/format';
import { useAdminList } from './use-admin';

interface Entry { id: number; action: string; entity: string; entityId: string | null; meta: object; createdAt: string; actorName: string | null }

export function Audit() {
  const t = useTranslations('admin');
  const common = useTranslations('common');
  const { dateTime } = useFormat();
  const [page, setPage] = useState(1);
  const query = useAdminList<Entry[]>('admin-audit', `/admin/audit?page=${page}`);
  return (
    <>
      <PageHeader title={t('audit')} />
      <Query query={query}>
        {(items) =>
          items.length === 0 ? <EmptyState title={t('empty')} /> : (
            <ul className="space-y-2">
              {items.map((e) => (
                <li key={e.id} className="card !p-4 text-sm">
                  <p className="font-bold">{e.action} <span className="font-normal text-muted">· {e.actorName ?? '—'} · {dateTime(e.createdAt)}</span></p>
                  <p className="break-all font-mono text-xs text-muted">{JSON.stringify(e.meta)}</p>
                </li>
              ))}
            </ul>
          )
        }
      </Query>
      <div className="mt-4 flex justify-between">
        <Button variant="outline" disabled={page === 1} onClick={() => setPage(page - 1)}>{common('prev')}</Button>
        <Button variant="outline" disabled={(query.data?.length ?? 0) < 20} onClick={() => setPage(page + 1)}>{common('nextPage')}</Button>
      </div>
    </>
  );
}
