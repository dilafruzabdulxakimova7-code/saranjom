'use client';
import type { SeriesPoint } from '@saranjom/shared';
import { useLocale, useTranslations } from 'next-intl';
import { useFormat } from '@/lib/format';
import { ColumnChart } from './charts';

export type Period = 'day' | 'week' | 'month';
export type Measure = 'count' | 'total';

/** "2026-12-13" as 13.12, "2026-12" as 12.26. */
export function periodLabel(key: string, long = false): string {
  const [year, month, day] = key.split('-');
  if (day) return long ? `${day}.${month}.${year}` : `${day}.${month}`;
  return long ? `${month}.${year}` : `${month}.${year!.slice(2)}`;
}

export function OrdersChart({ series, measure, label }: { series: SeriesPoint[]; measure: Measure; label: string }) {
  const locale = useLocale();
  const { money } = useFormat();
  const compact = new Intl.NumberFormat(locale === 'ru' ? 'ru-RU' : 'uz-UZ', { notation: 'compact', maximumFractionDigits: 1 });
  return (
    <ColumnChart label={label}
      points={series.map((p) => ({ key: p.key, label: periodLabel(p.key), long: periodLabel(p.key, true), value: p[measure] }))}
      format={measure === 'total' ? money : (v) => String(v)}
      tick={(v) => (measure === 'total' ? compact.format(v) : String(v))} />
  );
}

export function useSeriesColumns() {
  const t = useTranslations('panel');
  const { money } = useFormat();
  return [
    { header: t('periodColumn'), cell: (p: SeriesPoint) => periodLabel(p.key, true) },
    { header: t('count'), cell: (p: SeriesPoint) => p.count },
    { header: t('sum'), cell: (p: SeriesPoint) => <span className="tabular-nums">{money(p.total)}</span>, align: 'right' as const },
  ];
}
