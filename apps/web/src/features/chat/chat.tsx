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

export function Chat({ bookingId }: { bookingId: string }) {
  const t = useTranslations('chat');
  const { userId } = useAuth();
  const { dateTime } = useFormat();
  const queryClient = useQueryClient();
  const [text, setText] = useState('');
  const list = useRef<HTMLUListElement>(null);
  const thread = useQuery({
    queryKey: ['chat', bookingId],
    queryFn: () => api<Thread>(`/bookings/${bookingId}/messages`),
    refetchInterval: (query) => (query.state.data?.writable ? 5000 : false),
  });
  // A retry reuses the same client id, so the server never stores the message twice.
  const send = useMutation({
    mutationFn: (message: Outgoing) => api(`/bookings/${bookingId}/messages`, { method: 'POST', body: message }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['chat', bookingId] }),
  });

  const count = thread.data?.items.length ?? 0;
  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight });
  }, [count]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const body = text.trim();
    if (!body || send.isPending) return;
    send.mutate({ body, clientMessageId: crypto.randomUUID() }, { onSuccess: () => setText('') });
  };

  return (
    <section className="card">
      <h2 className="mb-3 text-lg">{t('title')}</h2>
      <Query query={thread} rows={1}>
        {({ items, writable }) => (
          <>
            <ul ref={list} aria-live="polite" className="max-h-80 space-y-2 overflow-y-auto">
              {items.length === 0 && <li className="text-sm text-muted">{t('empty')}</li>}
              {items.map((m) => {
                const mine = m.senderId === userId;
                return (
                  <li key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-sm ${mine ? 'bg-emerald-800 text-white' : 'bg-mint-100'}`}>
                      <p className="text-[11px] font-bold opacity-75">{mine ? t('you') : t('other')}</p>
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
                <input id={`chat-${bookingId}`} className="input" value={text} maxLength={2000} placeholder={t('placeholder')} onChange={(e) => setText(e.target.value)} />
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
