'use client';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from './button';

export const PAGE_SIZE = 20;

/** `total` comes from the server with every row, so an empty page reports 0. */
export function Pager({ page, total, onPage }: { page: number; total: number; onPage: (page: number) => void }) {
  const t = useTranslations('common');
  if (total <= PAGE_SIZE && page === 1) return null;
  const from = (page - 1) * PAGE_SIZE + 1;
  return (
    <nav className="mt-5 flex items-center justify-between gap-3">
      <Button variant="outline" disabled={page === 1} onClick={() => onPage(page - 1)}><ChevronLeft className="size-4" aria-hidden />{t('prev')}</Button>
      <p className="text-sm tabular-nums text-muted">{from}–{Math.max(from, Math.min(page * PAGE_SIZE, total))} / {total || '…'}</p>
      <Button variant="outline" disabled={page * PAGE_SIZE >= total} onClick={() => onPage(page + 1)}>{t('nextPage')}<ChevronRight className="size-4" aria-hidden /></Button>
    </nav>
  );
}
