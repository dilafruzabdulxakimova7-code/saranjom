'use client';
import { useQuery } from '@tanstack/react-query';
import type { Conversation } from '@saranjom/shared';
import { ChevronLeft, MessagesSquare, Search } from 'lucide-react';
import { usePathname, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Suspense, useState } from 'react';
import { Link } from '@/components/link';
import { EmptyState, Loading } from '@/components/ui/feedback';
import { PageHeader } from '@/components/ui/page';
import { Query } from '@/components/ui/query';
import { useAuth } from '@/features/auth/auth-provider';
import { StatusBadge } from '@/features/booking/status-badge';
import { Chat } from '@/features/chat/chat';
import { api } from '@/lib/api';
import { useFormat } from '@/lib/format';

const HOME = { customer: '/account', cleaner: '/cleaner', admin: '/admin' } as const;

/** Every order's chat in one place: list on the left, conversation on the right. */
function Inbox() {
  const t = useTranslations('cab');
  const booking = useTranslations('booking');
  const menu = useTranslations('menu');
  const { dateTime } = useFormat();
  const { profile } = useAuth();
  const selected = useSearchParams().get('id');
  const path = usePathname().replace(/^\/(uz|ru)/, '').replace(/\/$/, '');
  const [search, setSearch] = useState('');
  const query = useQuery({ queryKey: ['conversations'], queryFn: () => api<Conversation[]>('/conversations'), refetchInterval: 20_000 });
  const role = profile?.role ?? 'customer';
  // The same page serves every area; the order link must stay in the one the viewer is in.
  const home = path.startsWith('/admin') ? HOME.admin : path.startsWith('/cleaner') ? HOME.cleaner : HOME.customer;
  const detail = home === '/account' ? '/account/booking' : home === '/cleaner' ? '/cleaner/job' : '/admin/booking';

  return (
    <>
      <PageHeader title={role === 'admin' ? menu('chats') : t('chatsTitle')} />
      <Query query={query}>
        {(items) => {
          if (!items.length) {
            return <EmptyState title={t('chatsEmpty')} hint={t(role === 'admin' ? 'chatsHintAdmin' : role === 'cleaner' ? 'chatsHintCleaner' : 'chatsHintCustomer')} />;
          }
          const needle = search.trim().toLocaleLowerCase();
          const shown = needle ? items.filter((c) => c.peer.toLocaleLowerCase().includes(needle) || String(c.number).includes(needle)) : items;
          const current = items.find((c) => c.bookingId === selected);
          return (
            <div className="grid items-start gap-4 lg:grid-cols-[20rem_minmax(0,1fr)]">
              <div className={current ? 'hidden lg:block' : ''}>
                <label className="relative mb-3 block">
                  <span className="sr-only">{t('searchChats')}</span>
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
                  <input type="search" className="input !pl-10" placeholder={t('searchChats')} value={search} maxLength={60} onChange={(e) => setSearch(e.target.value)} />
                </label>
                <ul className="card divide-y divide-line !p-1.5 lg:max-h-[65dvh] lg:overflow-y-auto">
                  {shown.map((c) => (
                    <li key={c.bookingId}>
                      <Link href={`${path}/?id=${c.bookingId}`} aria-current={c.bookingId === selected ? 'true' : undefined}
                        className={`block rounded-xl px-3 py-3 ${c.bookingId === selected ? 'bg-mint-100' : 'hover:bg-mint-50'}`}>
                        <span className="flex items-baseline justify-between gap-2">
                          <span className="min-w-0 truncate font-bold text-emerald-900">{c.peer}</span>
                          <time className="shrink-0 text-[11px] text-muted">{dateTime(c.lastAt)}</time>
                        </span>
                        <span className="mt-0.5 flex items-center justify-between gap-2">
                          <span className={`min-w-0 truncate text-sm ${c.unread ? 'font-bold text-ink' : 'text-muted'}`}>{c.lastBody || t('noMessage')}</span>
                          {c.unread > 0 && <span className="shrink-0 rounded-full bg-gold-400 px-1.5 text-[11px] font-extrabold text-emerald-950" aria-label={t('unreadCount', { count: c.unread })}>{c.unread}</span>}
                        </span>
                        <span className="text-[11px] text-muted">{booking('number', { number: c.number })}</span>
                      </Link>
                    </li>
                  ))}
                  {!shown.length && <li className="px-3 py-6 text-center text-sm text-muted">{t('chatsEmpty')}</li>}
                </ul>
              </div>
              {current ? (
                <div className="min-w-0 space-y-3">
                  <Link href={`${path}/`} className="inline-flex min-h-11 items-center gap-1 text-sm font-bold text-emerald-700 lg:hidden">
                    <ChevronLeft className="size-4" aria-hidden />{t('backToChats')}
                  </Link>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2"><StatusBadge status={current.status} /><span className="text-sm font-semibold">{booking('number', { number: current.number })}</span></div>
                    <Link href={`${detail}/?id=${current.bookingId}`} className="btn btn-outline btn-sm">{t('openOrder')}</Link>
                  </div>
                  <Chat key={current.bookingId} bookingId={current.bookingId} heading={current.peer} tall />
                </div>
              ) : (
                <div className="hidden min-h-64 place-items-center rounded-card border border-dashed border-line text-muted lg:grid">
                  <p className="flex flex-col items-center gap-2"><MessagesSquare className="size-8 text-emerald-600" aria-hidden />{t('pickChat')}</p>
                </div>
              )}
            </div>
          );
        }}
      </Query>
    </>
  );
}

export const MessagesPage = () => <Suspense fallback={<Loading />}><Inbox /></Suspense>;
