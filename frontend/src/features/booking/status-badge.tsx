'use client';
import type { BookingStatus } from '@saranjom/shared';
import { useTranslations } from 'next-intl';

const STYLES: Record<BookingStatus, string> = {
  pending: 'bg-gold-200 text-gold-700',
  accepted: 'bg-mint-100 text-emerald-800',
  in_progress: 'bg-emerald-800 text-white',
  completed: 'bg-mint-200 text-emerald-950',
  cancelled: 'bg-red-50 text-danger',
};

export function StatusBadge({ status }: { status: BookingStatus }) {
  const t = useTranslations('status');
  return <span className={`chip ${STYLES[status]}`}>{t(status)}</span>;
}
