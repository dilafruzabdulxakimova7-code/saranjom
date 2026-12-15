'use client';
import { useQuery } from '@tanstack/react-query';
import { BadgeCheck, BriefcaseBusiness, Wallet } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { EmptyState } from '@/components/ui/feedback';
import { PageHeader } from '@/components/ui/page';
import { Query } from '@/components/ui/query';
import { Stat } from '@/components/ui/stat';
import { DataTable } from '@/components/ui/table';
import { api } from '@/lib/api';
import { useFormat } from '@/lib/format';

interface EarningsData { completedJobs: number; total: number; thisMonth: number; months: { month: string; jobs: number; total: number }[] }

/** "2026-12" as "12.2026" (uz) or a month name (ru). */
export function monthName(key: string, locale: string): string {
  const [year, month] = key.split('-');
  if (locale !== 'ru') return `${month}.${year}`;
  return new Intl.DateTimeFormat('ru-RU', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(Number(year), Number(month) - 1, 1)));
}

export function Earnings() {
  const t = useTranslations('staff');
  const menu = useTranslations('menu');
  const cleaner = useTranslations('cleaner');
  const locale = useLocale();
  const { money } = useFormat();
  const query = useQuery({ queryKey: ['earnings'], queryFn: () => api<EarningsData>('/cleaner/earnings') });
  return (
    <>
      <PageHeader title={menu('earnings')} subtitle={t('earningsLead')} />
      <Query query={query}>
        {(data) => (
          <div className="space-y-5">
            <ul className="grid grid-cols-2 gap-3 lg:grid-cols-3">
              <Stat tone="dark" Icon={Wallet} label={t('earnedTotal')} value={money(data.total)} />
              <Stat Icon={BriefcaseBusiness} label={t('earnedMonth')} value={money(data.thisMonth)} />
              <Stat Icon={BadgeCheck} label={t('doneJobs')} value={data.completedJobs} />
            </ul>
            {data.months.length === 0 ? <EmptyState title={t('noEarnings')} /> : (
              <section>
                <h2 className="mb-3 text-lg">{t('monthly')}</h2>
                <DataTable label={t('monthly')} rows={data.months} rowKey={(m) => m.month}
                  columns={[
                    { header: cleaner('month'), cell: (m) => monthName(m.month, locale) },
                    { header: t('doneJobs'), cell: (m) => m.jobs },
                    { header: cleaner('total'), cell: (m) => <span className="font-extrabold tabular-nums">{money(m.total)}</span>, align: 'right' },
                  ]} />
              </section>
            )}
          </div>
        )}
      </Query>
    </>
  );
}
