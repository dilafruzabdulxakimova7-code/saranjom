'use client';
import type { BookingDetail } from '@saranjom/shared';
import { BadgeCheck, Check, ClipboardList, type LucideIcon, Play, Sparkles, UserCheck } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useFormat } from '@/lib/format';

/** Where an order is on its way from booking to sign-off. Times come from the order's own history. */
export function Timeline({ booking }: { booking: BookingDetail }) {
  const t = useTranslations('cust');
  const { dateTime } = useFormat();
  const latest = (...types: string[]) => [...booking.events].reverse().find((e) => types.includes(e.type))?.createdAt;
  const { status, confirmedAt, cleaner } = booking;
  const assigned = !!cleaner && status !== 'pending';
  const started = status === 'in_progress' || status === 'completed';
  const steps: { label: string; Icon: LucideIcon; done: boolean; at?: string }[] = [
    { label: t('tlCreated'), Icon: ClipboardList, done: true, at: booking.createdAt },
    { label: t('tlAssigned'), Icon: UserCheck, done: assigned, at: assigned ? latest('accepted', 'assigned') : undefined },
    { label: t('tlStarted'), Icon: Play, done: started, at: started ? latest('started') : undefined },
    { label: t('tlFinished'), Icon: Sparkles, done: status === 'completed', at: latest('completed') },
    { label: t('tlConfirmed'), Icon: BadgeCheck, done: !!confirmedAt, at: confirmedAt ?? undefined },
  ];
  if (status === 'cancelled') return null;
  const current = steps.findIndex((s) => !s.done);

  return (
    <ol className="card grid gap-0 md:grid-cols-5 md:gap-2">
      {steps.map((step, i) => (
        <li key={step.label} aria-current={i === current ? 'step' : undefined} className="relative flex gap-3 pb-4 last:pb-0 md:flex-col md:items-center md:pb-0 md:text-center">
          {i < steps.length - 1 && (
            <span aria-hidden className={`absolute left-[1.05rem] top-9 h-[calc(100%-2.25rem)] w-0.5 md:left-[calc(50%+1.5rem)] md:top-[1.05rem] md:h-0.5 md:w-[calc(100%-2.5rem)] ${steps[i + 1]!.done ? 'bg-emerald-600' : 'bg-line'}`} />
          )}
          <span className={`grid size-9 shrink-0 place-items-center rounded-full border-2 ${step.done ? 'border-emerald-800 bg-emerald-800 text-white' : i === current ? 'border-gold-400 bg-gold-50 text-gold-700' : 'border-line bg-white text-muted'}`}>
            {step.done ? <Check className="size-4" aria-hidden /> : <step.Icon className="size-4" aria-hidden />}
          </span>
          <span className="min-w-0">
            <span className={`block text-sm leading-tight ${step.done || i === current ? 'font-bold text-emerald-900' : 'text-muted'}`}>{step.label}</span>
            {step.at && <time className="mt-0.5 block text-xs text-muted">{dateTime(step.at)}</time>}
          </span>
        </li>
      ))}
    </ol>
  );
}
