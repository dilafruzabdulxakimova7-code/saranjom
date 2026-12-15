'use client';
import { useTranslations } from 'next-intl';
import { EmptyState } from '@/components/ui/feedback';
import { PageHeader } from '@/components/ui/page';
import { Query } from '@/components/ui/query';
import { Stars } from '@/components/ui/stars';
import { useFormat } from '@/lib/format';
import { useCleanerProfile } from './use-cleaner';

export function Ratings() {
  const t = useTranslations('staff');
  const menu = useTranslations('menu');
  const cleaner = useTranslations('cleaner');
  const { date } = useFormat();
  return (
    <>
      <PageHeader title={menu('ratings')} subtitle={t('ratingsLead')} />
      <Query query={useCleanerProfile()}>
        {({ ratingAvg, ratingCount, reviews }) =>
          ratingCount === 0 ? <EmptyState title={cleaner('noReviews')} /> : (
            <div className="grid items-start gap-5 lg:grid-cols-[20rem_minmax(0,1fr)]">
              <section className="card text-center">
                <p className="text-5xl font-extrabold tabular-nums text-emerald-900">{ratingAvg}</p>
                <div className="my-2 flex justify-center"><Stars value={ratingAvg} /></div>
                <p className="text-sm text-muted">{t('ratingCount', { count: ratingCount })}</p>
                {/* The list holds the newest reviews, so the bars describe those. */}
                <h2 className="mb-2 mt-4 text-sm">{t('distribution')}</h2>
                <ul className="space-y-1.5 text-sm">
                  {[5, 4, 3, 2, 1].map((n) => {
                    const count = reviews.filter((r) => r.rating === n).length;
                    return (
                      <li key={n} className="grid grid-cols-[2rem_1fr_2rem] items-center gap-2">
                        <span className="font-semibold">{n}★</span>
                        <span className="h-2 overflow-hidden rounded-full bg-mint-100"><span className="block h-full rounded-full bg-gold-400" style={{ width: `${reviews.length ? (count / reviews.length) * 100 : 0}%` }} /></span>
                        <span className="text-right tabular-nums text-muted">{count}</span>
                      </li>
                    );
                  })}
                </ul>
              </section>
              <section>
                <h2 className="mb-3 text-lg">{t('latestReviews')}</h2>
                <ul className="space-y-3">
                  {reviews.map((r, i) => (
                    <li key={i} className="card !p-4">
                      <div className="flex items-center justify-between gap-2"><Stars value={r.rating} className="size-4" /><time className="text-xs text-muted">{date(r.createdAt)}</time></div>
                      {r.comment && <p className="mt-2 break-words">{r.comment}</p>}
                    </li>
                  ))}
                </ul>
              </section>
            </div>
          )
        }
      </Query>
    </>
  );
}
