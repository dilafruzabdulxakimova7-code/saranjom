'use client';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/feedback';
import { PageHeader } from '@/components/ui/page';
import { Query } from '@/components/ui/query';
import { api } from '@/lib/api';
import { useFormat } from '@/lib/format';
import { useAdminAction, useAdminList } from './use-admin';

interface Message { id: string; name: string; contact: string; message: string; handled: boolean; createdAt: string }

export function ContactMessages() {
  const t = useTranslations('admin');
  const { dateTime } = useFormat();
  const query = useAdminList<Message[]>('admin-messages', '/admin/contact-messages');
  const handle = useAdminAction<string>('admin-messages', (id) => api(`/admin/contact-messages/${id}/handled`, { method: 'POST' }));
  return (
    <>
      <PageHeader title={t('messages')} />
      <Query query={query}>
        {(items) =>
          items.length === 0 ? <EmptyState title={t('empty')} /> : (
            <ul className="space-y-3">
              {items.map((m) => (
                <li key={m.id} className="card">
                  <p className="font-bold">{m.name} · <span className="font-normal">{m.contact}</span></p>
                  <p className="mt-1 whitespace-pre-wrap">{m.message}</p>
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                    <time className="text-xs text-muted">{dateTime(m.createdAt)}</time>
                    {m.handled ? <span className="chip bg-mint-100">{t('handled')}</span> : <Button variant="outline" onClick={() => handle.mutate(m.id)}>{t('markHandled')}</Button>}
                  </div>
                </li>
              ))}
            </ul>
          )
        }
      </Query>
    </>
  );
}
