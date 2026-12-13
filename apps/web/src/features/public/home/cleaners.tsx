'use client';
import { useQuery } from '@tanstack/react-query';
import type { PublicCleaner } from '@saranjom/shared';
import { ClipboardList, FileCheck2, Star } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link } from '@/components/link';
import { Photo } from '@/components/ui/photo';
import { api } from '@/lib/api';

export function HomeCleaners() {
  const t = useTranslations('home');
  // Only cleaners who agreed to appear. While the API sleeps or nobody has agreed, the section still reads well.
  const cleaners = useQuery({ queryKey: ['public-cleaners'], queryFn: () => api<PublicCleaner[]>('/public/cleaners'), retry: false, staleTime: 5 * 60_000 }).data ?? [];
  const steps = [[ClipboardList, t('verifyStep1')], [FileCheck2, t('verifyStep2')], [Star, t('verifyStep3')]] as const;
  return (
    <section aria-labelledby="cleaners-title" className="container-page section">
      <div className="grid gap-10 lg:grid-cols-2 lg:items-center lg:gap-16">
        <div>
          <p className="eyebrow">{t('cleanersEyebrow')}</p>
          <h2 id="cleaners-title" className="title mt-3">{t('cleanersTitle')}</h2>
          <p className="lead mt-4">{t('cleanersText')}</p>
          <ol className="mt-8 space-y-3">
            {steps.map(([Icon, label]) => (
              <li key={label} className="flex items-center gap-4">
                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-mint-100 text-emerald-800"><Icon className="size-5" aria-hidden /></span>
                <span className="font-bold text-emerald-900">{label}</span>
              </li>
            ))}
          </ol>
        </div>

        <div className="space-y-4">
          {cleaners.length > 0 ? (
            <ul className="grid gap-4 sm:grid-cols-2">
              {cleaners.slice(0, 4).map((c) => (
                <li key={c.name} className="panel p-5">
                  <span aria-hidden className="grid size-14 place-items-center rounded-full bg-emerald-900 text-lg font-extrabold text-white">{c.name.slice(0, 1)}</span>
                  <h3 className="mt-3 text-lg">{c.name}</h3>
                  <p className="text-sm text-muted">{t('cleanerYears', { years: c.experienceYears })}</p>
                  <p className="mt-2 flex items-center gap-1.5 text-sm font-bold text-emerald-900">
                    {c.ratingCount > 0 ? <><Star className="size-4 fill-gold-400 text-gold-400" aria-hidden />{c.ratingAvg.toFixed(2)} <span className="font-medium text-muted">· {t('cleanerJobs', { count: c.completedJobs })}</span></> : t('cleanerNew')}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <figure className="relative overflow-hidden rounded-panel bg-sand shadow-card">
              <Photo name="heroTeam" sizes="(min-width: 1024px) 45vw, 100vw" className="aspect-[3/2] w-full" />
              <figcaption className="chip absolute bottom-3 right-3 bg-emerald-950/70 text-white">{t('sample')}</figcaption>
            </figure>
          )}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-panel bg-gold-50 p-5 ring-1 ring-gold-200">
            <div>
              <h3 className="text-lg">{t('becomeTitle')}</h3>
              <p className="text-sm text-muted">{t('becomeText')}</p>
            </div>
            <Link href="/account/become-cleaner" className="btn btn-primary">{t('becomeCta')}</Link>
          </div>
        </div>
      </div>
    </section>
  );
}
