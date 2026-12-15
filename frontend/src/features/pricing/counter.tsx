'use client';
import { Minus, Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';

export function Counter({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (value: number) => void }) {
  const t = useTranslations('calc');
  return (
    // On the narrowest phones the buttons move under a long label instead of widening the page.
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-xl border border-line bg-white px-3 py-2">
      <span className="min-w-0 break-words text-sm font-semibold">{label}</span>
      <div className="ml-auto flex shrink-0 items-center gap-1" role="group" aria-label={label}>
        <button type="button" className="btn btn-outline !px-0 w-11" aria-label={`${t('decrease')}: ${label}`} disabled={value <= min} onClick={() => onChange(value - 1)}>
          <Minus className="size-4" aria-hidden />
        </button>
        <output className="w-8 text-center font-bold tabular-nums">{value}</output>
        <button type="button" className="btn btn-outline !px-0 w-11" aria-label={`${t('increase')}: ${label}`} disabled={value >= max} onClick={() => onChange(value + 1)}>
          <Plus className="size-4" aria-hidden />
        </button>
      </div>
    </div>
  );
}
