'use client';
import { CircleAlert, CircleCheck, Inbox } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { type ReactNode, useEffect, useState } from 'react';
import { useErrorText } from '@/lib/errors';
import { Button } from './button';

export function Skeleton({ className = 'h-24' }: { className?: string }) {
  return <div className={`animate-pulse rounded-card bg-mint-100/70 ${className}`} aria-hidden />;
}

/** Skeleton list that explains a long wait (free hosting cold start). */
export function Loading({ rows = 3, className }: { rows?: number; className?: string }) {
  const t = useTranslations('common');
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), 4000);
    return () => clearTimeout(timer);
  }, []);
  return (
    <div className="space-y-3" role="status">
      <span className="sr-only">{t('loading')}</span>
      {slow && <p className="rounded-xl bg-gold-200/60 px-4 py-3 text-sm text-gold-700">{t('waking')}</p>}
      {Array.from({ length: rows }, (_, i) => <Skeleton key={i} className={className} />)}
    </div>
  );
}

export function EmptyState({ title, hint, children }: { title: string; hint?: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-card border border-dashed border-line bg-white/60 px-6 py-10 text-center">
      <Inbox className="size-8 text-emerald-600" aria-hidden />
      <p className={hint ? 'font-bold text-emerald-900' : 'text-muted'}>{title}</p>
      {hint && <p className="max-w-sm text-sm text-muted">{hint}</p>}
      {children}
    </div>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const t = useTranslations('common');
  const text = useErrorText();
  return (
    <div role="alert" className="flex flex-col items-center gap-3 rounded-card border border-danger/25 bg-red-50 px-6 py-8 text-center">
      <CircleAlert className="size-8 text-danger" aria-hidden />
      <p className="text-danger">{text(error)}</p>
      {onRetry && <Button variant="outline" onClick={onRetry}>{t('retry')}</Button>}
    </div>
  );
}

export function Alert({ tone = 'error', children }: { tone?: 'error' | 'success' | 'info'; children: ReactNode }) {
  const styles = { error: 'bg-red-50 text-danger', success: 'bg-mint-100 text-emerald-900', info: 'bg-gold-200/60 text-gold-700' };
  const Icon = tone === 'success' ? CircleCheck : CircleAlert;
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={`flex items-start gap-2 rounded-xl px-4 py-3 text-sm ${styles[tone]}`}>
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
      <div>{children}</div>
    </div>
  );
}

export function ErrorAlert({ error }: { error: unknown }) {
  const text = useErrorText();
  return error ? <Alert>{text(error)}</Alert> : null;
}
