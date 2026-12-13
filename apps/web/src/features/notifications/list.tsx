'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, CalendarPlus, CheckCheck, FileText, type LucideIcon, Megaphone, MessageSquare, Star, TriangleAlert, UserPlus, Wallet } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Link } from '@/components/link';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/feedback';
import { PageHeader } from '@/components/ui/page';
import { Query } from '@/components/ui/query';
import { Tabs } from '@/components/ui/tabs';
import { useAuth } from '@/features/auth/auth-provider';
import { api } from '@/lib/api';
import { useFormat } from '@/lib/format';
import { PushToggle } from './push-toggle';
import { notificationTarget } from './target';

export interface Notice { id: number; type: string; data: { bookingId?: string; number?: number; title?: string; body?: string }; readAt: string | null; createdAt: string }

const ICONS: [RegExp, LucideIcon][] = [
  [/^message/, MessageSquare], [/^review/, Star], [/^complaint/, TriangleAlert], [/^application/, UserPlus], [/^document/, FileText],
  [/^payment/, Wallet], [/^announcement/, Megaphone], [/^(booking|job)/, CalendarPlus],
];

export const useNotifications = () => useQuery({ queryKey: ['notifications'], queryFn: () => api<{ items: Notice[]; unread: number }>('/notifications'), refetchInterval: 30_000 });

export function useMarkRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (ids?: number[]) => api('/notifications/read', { method: 'POST', body: ids ? { ids } : {} }),
    onSuccess: () => Promise.all(['notifications', 'unread'].map((key) => queryClient.invalidateQueries({ queryKey: [key] }))),
  });
}

/** One notification as a row that opens what it is about and counts as read once opened. */
export function NoticeRow({ item, onOpen }: { item: Notice; onOpen: (item: Notice) => void }) {
  const t = useTranslations('notifications');
  const { dateTime } = useFormat();
  const { profile } = useAuth();
  const href = notificationTarget(item, profile?.role ?? 'customer');
  const Icon = ICONS.find(([pattern]) => pattern.test(item.type))?.[1] ?? Bell;
  const text = item.type === 'announcement' ? item.data.title : t(item.type as 'message', { number: item.data.number ?? '' });
  const body = (
    <>
      <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${item.readAt ? 'bg-sand text-muted' : 'bg-mint-100 text-emerald-800'}`}><Icon className="size-5" aria-hidden /></span>
      <span className="min-w-0 flex-1">
        <span className={`block text-sm ${item.readAt ? '' : 'font-bold text-emerald-900'}`}>{text}</span>
        {item.type === 'announcement' && <span className="block text-sm text-muted">{item.data.body}</span>}
        <time className="block text-xs text-muted">{dateTime(item.createdAt)}</time>
      </span>
      {!item.readAt && <span className="mt-2 size-2.5 shrink-0 rounded-full bg-gold-400" aria-hidden />}
    </>
  );
  const look = 'flex w-full items-start gap-3 rounded-xl px-2.5 py-3 text-left hover:bg-mint-50';
  return (
    <li>
      {href ? <Link href={href} className={look} onClick={() => onOpen(item)}>{body}</Link>
        : <button type="button" className={look} onClick={() => onOpen(item)}>{body}</button>}
    </li>
  );
}

export function Notifications() {
  const t = useTranslations('notifications');
  const cab = useTranslations('cab');
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const query = useNotifications();
  const read = useMarkRead();
  const open = (item: Notice) => { if (!item.readAt) read.mutate([item.id]); };

  return (
    <>
      <PageHeader title={t('title')}
        actions={<Button variant="outline" busy={read.isPending} disabled={!query.data?.unread} onClick={() => read.mutate(undefined)}><CheckCheck className="size-4" aria-hidden />{t('markAll')}</Button>} />
      <div className="mb-4"><PushToggle /></div>
      <Tabs label={cab('filter')} value={filter} onChange={setFilter}
        items={[{ value: 'all', label: cab('all') }, { value: 'unread', label: cab('unread'), count: query.data?.unread }]} />
      <Query query={query}>
        {({ items }) => {
          const shown = filter === 'unread' ? items.filter((i) => !i.readAt) : items;
          return shown.length === 0 ? <EmptyState title={t('empty')} /> : (
            <ul className="card divide-y divide-line !p-2">{shown.map((item) => <NoticeRow key={item.id} item={item} onOpen={open} />)}</ul>
          );
        }}
      </Query>
    </>
  );
}
