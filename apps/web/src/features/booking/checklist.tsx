'use client';
import type { BookingDetail } from '@saranjom/shared';
import { useLocale, useTranslations } from 'next-intl';
import { ErrorAlert } from '@/components/ui/feedback';
import { api } from '@/lib/api';
import { useBookingAction } from './use-booking';

/** The task list copied onto the order. The assigned cleaner ticks it off while working. */
export function Checklist({ booking, canTick }: { booking: BookingDetail; canTick: boolean }) {
  const t = useTranslations('cust');
  const locale = useLocale();
  const tick = useBookingAction<{ index: number; done: boolean }>(booking.id, (body) => api(`/cleaner/jobs/${booking.id}/checklist`, { method: 'PATCH', body }));
  const items = booking.checklist;
  if (!items.length) return null;
  // Show the tick at once; the refetch confirms or reverts it.
  const isDone = (index: number) => (tick.isPending && tick.variables.index === index ? tick.variables.done : items[index]!.done);
  const done = items.filter((_, i) => isDone(i)).length;
  return (
    <section className="card">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg">{t('checklist')}</h2>
        <p className="text-sm font-semibold text-muted">{t('checklistProgress', { done, total: items.length })}</p>
      </div>
      <div className="mb-3 h-1.5 overflow-hidden rounded-full bg-mint-100" aria-hidden>
        <div className="h-full rounded-full bg-emerald-700 transition-[width] duration-300" style={{ width: `${(done / items.length) * 100}%` }} />
      </div>
      <ErrorAlert error={tick.error} />
      <ul>
        {items.map((item, i) => (
          <li key={i}>
            <label className={`flex min-h-11 items-center gap-3 py-1 text-sm ${canTick ? 'cursor-pointer' : ''}`}>
              <input type="checkbox" className="size-5 shrink-0 accent-emerald-800" checked={isDone(i)} disabled={!canTick || tick.isPending}
                onChange={(e) => tick.mutate({ index: i, done: e.target.checked })} />
              <span className={isDone(i) ? 'text-muted line-through' : ''}>{locale === 'ru' ? item.ru : item.uz}</span>
            </label>
          </li>
        ))}
      </ul>
    </section>
  );
}
