'use client';
import type { Service } from '@saranjom/shared';
import { ArrowRight, Check, Clock } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { Link, useNavigate } from '@/components/link';
import { EmptyState } from '@/components/ui/feedback';
import { Breadcrumbs } from '@/components/ui/page-hero';
import { Photo } from '@/components/ui/photo';
import { Query } from '@/components/ui/query';
import { Counter } from '@/features/pricing/counter';
import { quoteFor } from '@/features/pricing/quote';
import { LIMITS } from '@saranjom/shared';
import { type Catalog, useCatalog } from '@/lib/catalog';
import { useDraft } from '@/lib/draft';
import { useFormat, useLocalized } from '@/lib/format';
import { photoFor, ServiceCard, startingHours, startingPrice } from './service-card';

/** Sticky card: size and extras change the price as you go, and carry over to booking. */
function Estimator({ catalog, service }: { catalog: Catalog; service: Service }) {
  const t = useTranslations('services');
  const calc = useTranslations('calc');
  const pub = useTranslations('pub');
  const name = useLocalized();
  const { money } = useFormat();
  const { draft, update } = useDraft();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  if (!draft) return null;
  const result = quoteFor(catalog, { ...draft, serviceSlug: service.slug });
  return (
    <div className="panel p-5 shadow-float sm:p-6">
      <h2 className="text-lg">{pub('forYou')}</h2>
      <div className="mt-4 space-y-2">
        <Counter label={calc('rooms')} value={draft.rooms} min={LIMITS.minRooms} max={LIMITS.maxRooms} onChange={(rooms) => update({ rooms })} />
        <Counter label={calc('bathrooms')} value={draft.bathrooms} min={LIMITS.minBathrooms} max={LIMITS.maxBathrooms} onChange={(bathrooms) => update({ bathrooms })} />
      </div>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="btn btn-ghost mt-2 w-full !justify-between">
        {pub('addExtras')}
        <span className="chip bg-mint-100 text-emerald-900">{draft.extraSlugs.length}</span>
      </button>
      {open && (
        <ul className="mt-1 space-y-1">
          {catalog.extras.map((extra) => {
            const checked = draft.extraSlugs.includes(extra.slug);
            return (
              <li key={extra.slug}>
                <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-2 text-sm hover:bg-mint-50">
                  <input type="checkbox" className="size-4 accent-emerald-800" checked={checked}
                    onChange={() => update({ extraSlugs: checked ? draft.extraSlugs.filter((s) => s !== extra.slug) : [...draft.extraSlugs, extra.slug] })} />
                  <span className="flex-1 font-medium">{name(extra)}</span>
                  <span className="shrink-0 tabular-nums text-muted">+{money(extra.price)}</span>
                </label>
              </li>
            );
          })}
        </ul>
      )}
      {result && (
        <div className="mt-4 border-t border-line pt-4" aria-live="polite">
          <p className="flex items-baseline justify-between gap-3">
            <span className="font-semibold text-muted">{pub('yourPrice')}</span>
            <span className="text-3xl font-extrabold tabular-nums text-emerald-900" data-testid="quote-total">{money(result.quote.total)}</span>
          </p>
          <p className="mt-1 text-sm text-muted">{calc('duration', { hours: Math.round((result.quote.durationMinutes / 60) * 10) / 10 })}</p>
        </div>
      )}
      <button type="button" className="btn btn-primary btn-lg mt-4 w-full" onClick={() => { update({ serviceSlug: service.slug, step: 1 }); navigate.push('/book'); }}>
        {t('book')}<ArrowRight className="size-5" aria-hidden />
      </button>
    </div>
  );
}

export function ServiceDetails() {
  const t = useTranslations('services');
  const pub = useTranslations('pub');
  const nav = useTranslations('nav');
  const home = useTranslations('home');
  const locale = useLocale() === 'ru' ? 'ru' : 'uz';
  const name = useLocalized();
  const { money } = useFormat();
  const slug = useSearchParams().get('slug');
  return (
    <Query query={useCatalog()}>
      {(catalog) => {
        const service = catalog.services.find((s) => s.slug === slug);
        if (!service) {
          return (
            <div className="container-page py-12">
              <h1 className="sr-only">{t('notFound')}</h1>
              <EmptyState title={t('notFound')}><Link href="/services" className="btn btn-primary">{nav('services')}</Link></EmptyState>
            </div>
          );
        }
        const rows = [
          [t('basePrice'), money(service.basePrice)],
          [t('perRoom'), money(service.pricePerRoom)],
          [t('perBathroom'), money(service.pricePerBathroom)],
        ];
        const others = catalog.services.filter((s) => s.slug !== service.slug).slice(0, 3);
        return (
          <>
            <div className="container-page pt-3">
              <Breadcrumbs trail={[{ href: '/', label: pub('home') }, { href: '/services', label: nav('services') }, { label: name(service) }]} />
              <div className="relative mt-2 overflow-hidden rounded-[2rem] bg-emerald-950">
                <Photo name={photoFor(service)} alt="" priority sizes="(min-width: 1280px) 1216px, 100vw" className="aspect-[4/3] w-full opacity-90 sm:aspect-[21/9]" />
                <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-emerald-950/90 via-emerald-950/25 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 p-5 sm:p-8">
                  <p className="flex flex-wrap gap-2">
                    <span className="chip bg-white text-emerald-900"><Clock className="size-3.5" aria-hidden />{home('hours', { hours: startingHours(service) })}</span>
                    <span className="chip bg-gold-400 text-emerald-950">{money(startingPrice(service))} {home('from')}</span>
                  </p>
                  <h1 className="title mt-3 !text-white">{name(service)}</h1>
                </div>
              </div>
            </div>

            <div className="container-page grid gap-10 py-10 lg:grid-cols-[1.25fr_0.75fr] lg:gap-14">
              <div className="space-y-12">
                <p className="lead">{name(service, 'description')}</p>
                {!!service.checklist?.length && (
                  <section aria-labelledby="included-title">
                    <h2 id="included-title" className="text-2xl">{pub('included')}</h2>
                    <p className="mt-1 text-sm text-muted">{pub('includedText')}</p>
                    <ul className="mt-5 grid gap-x-6 sm:grid-cols-2">
                      {service.checklist.map((task) => (
                        <li key={task.uz} className="flex gap-3 border-b border-line py-3">
                          <Check className="mt-0.5 size-5 shrink-0 text-emerald-600" aria-hidden />
                          <span className="font-medium">{task[locale]}</span>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
                <section aria-labelledby="price-title">
                  <h2 id="price-title" className="text-2xl">{pub('priceParts')}</h2>
                  <dl className="panel mt-4 divide-y divide-line px-5">
                    {rows.map(([label, value]) => (
                      <div key={label} className="flex justify-between gap-4 py-4"><dt className="text-muted">{label}</dt><dd className="text-right font-extrabold tabular-nums text-emerald-900">{value}</dd></div>
                    ))}
                  </dl>
                </section>
              </div>
              <aside className="lg:sticky lg:top-24 lg:self-start"><Estimator catalog={catalog} service={service} /></aside>
            </div>

            {others.length > 0 && (
              <section aria-labelledby="others-title" className="bg-sand">
                <div className="container-page section">
                  <h2 id="others-title" className="title mb-8">{home('servicesAll')}</h2>
                  <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{others.map((s) => <li key={s.slug}><ServiceCard service={s} /></li>)}</ul>
                </div>
              </section>
            )}
          </>
        );
      }}
    </Query>
  );
}
