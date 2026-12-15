'use client';
import { ArrowRight, BadgeCheck, Calculator, Camera } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link } from '@/components/link';
import { Photo } from '@/components/ui/photo';
import { useCatalog } from '@/lib/catalog';

export function Hero() {
  const t = useTranslations('home');
  const catalog = useCatalog().data;
  // Facts taken from the live catalog and rules, not invented marketing numbers.
  const facts = [
    [catalog?.services.length, t('statServices')],
    [catalog?.areas.length, t('statAreas')],
    [catalog?.booking.freeCancelHours, t('statCancel')],
  ] as const;
  return (
    <section className="relative overflow-hidden">
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(60rem_34rem_at_88%_0%,var(--color-mint-100),transparent_70%),radial-gradient(40rem_24rem_at_0%_20%,var(--color-gold-50),transparent_70%)]" />
      <div className="container-page relative grid items-center gap-10 pb-24 pt-8 sm:pt-12 lg:grid-cols-[1.02fr_1fr] lg:gap-14 lg:pb-32 lg:pt-16">
        <div className="animate-rise">
          <p className="eyebrow">{t('eyebrow')}</p>
          <h1 className="display mt-4">
            {t('title')}
            <span className="mt-1 block text-emerald-700">{t('titleAccent')}</span>
          </h1>
          <p className="lead mt-5 max-w-xl">{t('lead')}</p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link href="/book" className="btn btn-primary btn-lg">{t('ctaBook')}<ArrowRight className="size-5" aria-hidden /></Link>
            <a href="#quick" className="btn btn-outline btn-lg"><Calculator className="size-5" aria-hidden />{t('ctaPrice')}</a>
          </div>
          <dl className="mt-10 grid max-w-lg grid-cols-3 gap-4 border-t border-line pt-6">
            {facts.map(([value, label]) => (
              <div key={label} className="flex flex-col-reverse justify-end">
                <dt className="text-xs font-semibold leading-snug text-muted sm:text-sm">{label}</dt>
                <dd className="text-2xl font-extrabold tabular-nums text-emerald-900 sm:text-3xl">{value ?? '—'}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="relative mx-auto w-full max-w-xl animate-rise [animation-delay:120ms] lg:max-w-none">
          <figure className="overflow-hidden rounded-[2rem] rounded-tr-[6rem] bg-sand shadow-float">
            <Photo name="team" priority sizes="(min-width: 1024px) 45vw, 92vw" className="aspect-[4/5] w-full brightness-110 saturate-[1.05] sm:aspect-square lg:aspect-[5/6]" />
            <figcaption className="sr-only">{t('sample')}</figcaption>
          </figure>
          <span className="chip absolute bottom-3 right-3 bg-emerald-950/70 text-white">{t('sample')}</span>

          <div className="absolute -left-2 top-8 flex max-w-60 items-center gap-3 rounded-2xl bg-white/95 p-3 pr-4 shadow-float sm:-left-6">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-mint-100 text-emerald-800"><BadgeCheck className="size-5" aria-hidden /></span>
            <p className="text-sm leading-tight"><strong className="block text-emerald-900">{t('verified')}</strong><span className="text-xs text-muted">{t('verifiedText')}</span></p>
          </div>

          <div className="absolute -bottom-6 -left-1 w-40 sm:-left-8 sm:w-52">
            <div className="overflow-hidden rounded-2xl border-4 border-cream bg-sand shadow-float">
              <Photo name="heroDetail" alt="" sizes="220px" className="aspect-[4/3] w-full" />
              <p className="flex items-center gap-2 bg-white px-3 py-2 text-xs">
                <Camera className="size-4 shrink-0 text-gold-600" aria-hidden />
                <span className="leading-tight"><strong className="block text-emerald-900">{t('report')}</strong><span className="text-muted">{t('reportText')}</span></span>
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
