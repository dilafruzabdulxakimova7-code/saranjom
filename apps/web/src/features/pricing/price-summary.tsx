'use client';
import type { QuoteLine } from '@saranjom/shared';
import { useTranslations } from 'next-intl';
import { useFormat, useLocalized } from '@/lib/format';

interface Named { slug: string; nameUz: string; nameRu: string }

export function PriceSummary({ lines, total, minutes, extras }: { lines: QuoteLine[]; total: number; minutes: number; extras: Named[] }) {
  const t = useTranslations('calc');
  const name = useLocalized();
  const { money } = useFormat();
  const label = (line: QuoteLine) => {
    if (line.code === 'extra') {
      const extra = extras.find((e) => e.slug === line.ref);
      return extra ? name(extra) : (line.ref ?? '');
    }
    return t(({ base: 'base', rooms: 'roomsLine', bathrooms: 'bathroomsLine', area: 'areaLine' } as const)[line.code]);
  };
  return (
    <div aria-live="polite">
      <dl className="space-y-1.5 text-sm">
        {lines.map((line) => (
          <div key={`${line.code}-${line.ref ?? ''}`} className="flex justify-between gap-4">
            <dt className="text-muted">{label(line)}</dt>
            <dd className="shrink-0 tabular-nums">{money(line.amount)}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-3 flex items-baseline justify-between gap-4 border-t border-line pt-3">
        <span className="font-bold">{t('total')}</span>
        <span className="text-2xl font-extrabold tabular-nums text-emerald-800" data-testid="quote-total">{money(total)}</span>
      </div>
      <p className="mt-1 text-sm text-muted">{t('duration', { hours: Math.round((minutes / 60) * 10) / 10 })}</p>
    </div>
  );
}
