'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { Link } from '@/components/link';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/feedback';
import { PageHeader } from '@/components/ui/page';
import { Query } from '@/components/ui/query';
import { useAuth } from '@/features/auth/auth-provider';
import { api } from '@/lib/api';
import { useFormat } from '@/lib/format';
import { PushToggle } from './push-toggle';

interface Item { id: number; type: string; data: { bookingId?: string; number?: number; title?: string; body?: string }; readAt: string | null; createdAt: string }

export function Notifications() {
  const t = useTranslations('notifications');
  const { dateTime } = useFormat();
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: ['notifications'], queryFn: () => api<{ items: Item[]; unread: number }>('/notifications') });
  const readAll = useMutation({
    mutationFn: () => api('/notifications/read', { method: 'POST', body: {} }),
    onSuccess: () => Promise.all([queryClient.invalidateQueries({ queryKey: ['notifications'] }), queryClient.invalidateQueries({ queryKey: ['unread'] })]),
  });

  const target = (item: Item): string | null => {
    const role = profile?.role;
    if (item.type.startsWith('application')) return item.type === 'application_new' ? '/admin/applications' : item.type === 'application_approved' ? '/cleaner' : '/account/become-cleaner';
    if (item.type === 'complaint_new') return '/admin/complaints';
    if (!item.data.bookingId) return null;
    if (role === 'admin') return `/admin/booking/?id=${item.data.bookingId}`;
    if (item.type === 'job_available') return '/cleaner';
    return `${role === 'cleaner' ? '/cleaner/job' : '/account/booking'}/?id=${item.data.bookingId}`;
  };

  return (
    <>
      <PageHeader title={t('title')} actions={<Button variant="outline" busy={readAll.isPending} disabled={!query.data?.unread} onClick={() => readAll.mutate()}>{t('markAll')}</Button>} />
      <div className="mb-4"><PushToggle /></div>
      <Query query={query}>
        {({ items }) =>
          items.length === 0 ? <EmptyState title={t('empty')} /> : (
            <ul className="space-y-2">
              {items.map((item) => {
                const href = target(item);
                const text = item.type === 'announcement' ? item.data.title : t(item.type as 'message', { number: item.data.number ?? '' });
                const body = (
                  <>
                    <p className={item.readAt ? '' : 'font-bold'}>{!item.readAt && <span className="mr-2 inline-block size-2 rounded-full bg-gold-400 align-middle" />}{text}</p>
                    {item.type === 'announcement' && <p className="text-sm">{item.data.body}</p>}
                    <time className="text-xs text-muted">{dateTime(item.createdAt)}</time>
                  </>
                );
                return <li key={item.id} className="card !p-4">{href ? <Link href={href} className="block">{body}</Link> : body}</li>;
              })}
            </ul>
          )
        }
      </Query>
    </>
  );
}
