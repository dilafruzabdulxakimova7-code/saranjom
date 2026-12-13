'use client';
import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { PageHeader } from '@/components/ui/page';
import { Query } from '@/components/ui/query';
import { api } from '@/lib/api';
import { useFormat } from '@/lib/format';
import { useCleanerProfile } from './settings';

interface EarningsData { completedJobs: number; total: number; thisMonth: number; months: { month: string; jobs: number; total: number }[] }

export function Earnings() {
  const t = useTranslations('cleaner');
  const { money, date } = useFormat();
  const query = useQuery({ queryKey: ['earnings'], queryFn: () => api<EarningsData>('/cleaner/earnings') });
  const profile = useCleanerProfile().data;
  return (
    <>
      <PageHeader title={t('earnings')} />
      <Query query={query}>
        {(data) => (
          <>
            <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {[
                [t('thisMonth'), money(data.thisMonth)],
                [t('total'), money(data.total)],
                [t('completed'), String(data.completedJobs)],
                [t('ratingLabel'), profile?.ratingCount ? `★ ${profile.ratingAvg} (${profile.ratingCount})` : '—'],
              ].map(([label, value]) => (
                <div key={label} className="card"><dt className="text-sm text-muted">{label}</dt><dd className="mt-1 text-xl font-extrabold text-emerald-800">{value}</dd></div>
              ))}
            </dl>
            {data.months.length > 0 && (
              <table className="card mt-4 w-full text-left text-sm">
                <thead><tr><th scope="col" className="p-3">{t('month')}</th><th scope="col" className="p-3">{t('completed')}</th><th scope="col" className="p-3">{t('total')}</th></tr></thead>
                <tbody className="divide-y divide-line">
                  {data.months.map((m) => <tr key={m.month}><td className="p-3">{m.month}</td><td className="p-3">{m.jobs}</td><td className="p-3 font-semibold">{money(m.total)}</td></tr>)}
                </tbody>
              </table>
            )}
            <section className="mt-6">
              <h2 className="mb-3 text-lg">{t('reviews')}</h2>
              {!profile?.reviews.length && <p className="text-muted">{t('noReviews')}</p>}
              <ul className="space-y-2">
                {profile?.reviews.map((r, i) => (
                  <li key={i} className="card !p-4"><p className="font-bold text-gold-700">{'★'.repeat(r.rating)}</p>{r.comment && <p>{r.comment}</p>}<time className="text-xs text-muted">{date(r.createdAt)}</time></li>
                ))}
              </ul>
            </section>
          </>
        )}
      </Query>
    </>
  );
}
