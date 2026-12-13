'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Send } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { type FormEvent, useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { ErrorAlert } from '@/components/ui/feedback';
import { Query } from '@/components/ui/query';
import { useAuth } from '@/features/auth/auth-provider';
import { api } from '@/lib/api';
import { useFormat } from '@/lib/format';

interface Message { id: number; senderId: string; body: string; clientMessageId: string; createdAt: string }
interface Thread { writable: boolean; items: Message[] }
interface Outgoing { body: string; clientMessageId: string }

/** `names` labels messages by sender; used by admins, who are not part of the conversation. */
export function Chat({ bookingId, names, heading, tall }: { bookingId: string; names?: Record<string, string>; heading?: string; tall?: boolean }) {
  const t = useTranslations('chat');
  const cab = useTranslations('cab');
  const { userId, profile } = useAuth();
  const monitoring = profile?.role === 'admin';
  const { dateTime } = useFormat();
  const queryClient = useQueryClient();
  const [text, setText] = useState('');
  const list = useRef<HTMLUListElement>(null);
  const thread = useQuery({
    queryKey: ['chat', bookingId],
    queryFn: () => api<Thread>(`/bookings/${bookingId}/messages`),
    // Admins read on demand: every fetch of someone else's chat is written to the audit log.
    refetchInterval: (query) => (query.state.data?.writable && !monitoring ? 5000 : false),
  });
  // A retry reuses the same client id, so the server never stores the message twice.
  const send = useMutation({
    mutationFn: (message: Outgoing) => api(`/bookings/${bookingId}/messages`, { method: 'POST', body: message }),
    onSuccess: () => Promise.all([['chat', bookingId], ['conversations']].map((queryKey) => queryClient.invalidateQueries({ queryKey }))),
  });

  const count = thread.data?.items.length ?? 0;
  const lastId = thread.data?.items.at(-1)?.id;
  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight });
  }, [count]);
  useEffect(() => {
    if (!lastId || monitoring) return;
    api(`/bookings/${bookingId}/messages/read`, { method: 'POST', body: { lastId } })
      .then(() => queryClient.invalidateQueries({ queryKey: ['conversations'] }))
      .catch(() => undefined);
  }, [bookingId, lastId, monitoring, queryClient]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const body = text.trim();
    if (!body || send.isPending) return;
    send.mutate({ body, clientMessageId: crypto.randomUUID() }, { onSuccess: () => setText('') });
  };

  return (
    <section className="card">
      <h2 className="mb-3 text-lg">{heading ?? t('title')}</h2>
      {monitoring && <p className="mb-3 rounded-xl bg-gold-200/60 px-3 py-2 text-xs text-gold-700">{cab('monitorNote')}</p>}
      <Query query={thread} rows={1}>
        {({ items, writable }) => (
          <>
            <ul ref={list} aria-live="polite" className={`space-y-2 overflow-y-auto overscroll-contain ${tall ? 'h-[min(55dvh,32rem)]' : 'max-h-80'}`}>
              {items.length === 0 && <li className="text-sm text-muted">{t('empty')}</li>}
              {items.map((m) => {
                const mine = m.senderId === userId;
                return (
                  <li key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-sm ${mine ? 'bg-emerald-800 text-white' : 'bg-mint-100'}`}>
                      <p className="text-[11px] font-bold opacity-75">{mine ? t('you') : (names?.[m.senderId] ?? t('other'))}</p>
                      <p className="whitespace-pre-wrap break-words">{m.body}</p>
                      <time className="block text-right text-[11px] opacity-70">{dateTime(m.createdAt)}</time>
                    </div>
                  </li>
                );
              })}
            </ul>
            {send.isError && (
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <ErrorAlert error={send.error} />
                <Button variant="outline" onClick={() => send.mutate(send.variables!, { onSuccess: () => setText('') })}>{t('send')}</Button>
              </div>
            )}
            {writable ? (
              <form onSubmit={submit} className="mt-3 flex gap-2">
                <label className="sr-only" htmlFor={`chat-${bookingId}`}>{t('placeholder')}</label>
                <input id={`chat-${bookingId}`} className="input" value={text} maxLength={2000} placeholder={t('placeholder')} enterKeyHint="send" onChange={(e) => setText(e.target.value)} />
                <Button type="submit" busy={send.isPending} disabled={!text.trim()} aria-label={t('send')}><Send className="size-4" aria-hidden /></Button>
              </form>
            ) : (
              <p className="mt-3 text-sm text-muted">{t('closed')}</p>
            )}
          </>
        )}
      </Query>
    </section>
  );
}
