'use client';
import { ArrowRight, Clock, Search } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useNavigate } from '@/components/link';
import { PageHero } from '@/components/ui/page-hero';
import { Query } from '@/components/ui/query';
import { Calculator } from '@/features/pricing/calculator';
import { startingHours, startingPrice } from '@/features/services/service-card';
import { useCatalog } from '@/lib/catalog';
import { useDraft } from '@/lib/draft';
import { useFormat, useLocalized } from '@/lib/format';

const AREA_PREVIEW = 8;

export function PricingPage() {
  const t = useTranslations('pricing');
  const pub = useTranslations('pub');
  const calc = useTranslations('calc');
  const home = useTranslations('home');
  const services = useTranslations('services');
  const name = useLocalized();
  const { money } = useFormat();
  const { update } = useDraft();
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [all, setAll] = useState(false);
  const catalog = useCatalog();

  return (
    <>
      <PageHero crumb={t('title')} title={t('title')} lead={t('subtitle')}>
        <a href="#calculator" className="btn btn-primary">{calc('title')}<ArrowRight className="size-4" aria-hidden /></a>
      </PageHero>

      <Query query={catalog}>
        {(data) => {
          const needle = search.trim().toLocaleLowerCase();
          const areas = data.areas.filter((a) => !needle || name(a).toLocaleLowerCase().includes(needle));
          const shownAreas = all || needle ? areas : areas.slice(0, AREA_PREVIEW);
          return (
            <>
              <section aria-labelledby="plans-title" className="container-page section">
                <h2 id="plans-title" className="title">{pub('plansTitle')}</h2>
                <p className="lead mt-3 max-w-2xl">{pub('plansText')}</p>
                <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {data.services.map((s) => (
                    <li key={s.slug} className="panel card-link flex flex-col gap-3 p-6">
                      <h3 className="text-lg">{name(s)}</h3>
                      <p><span className="text-3xl font-extrabold tabular-nums text-emerald-900">{money(startingPrice(s))}</span> <span className="text-sm font-semibold text-muted">{services('from')}</span></p>
                      <p className="flex items-center gap-2 text-sm font-semibold text-muted"><Clock className="size-4" aria-hidden />{home('hours', { hours: startingHours(s) })}</p>
                      <p className="flex-1 text-sm text-muted">{name(s, 'description')}</p>
                      <button type="button" className="btn btn-outline mt-2" onClick={() => { update({ serviceSlug: s.slug, step: 1 }); navigate.push('/book'); }}>
                        {services('book')}<span className="sr-only">: {name(s)}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>

              <section id="calculator" aria-labelledby="calc-title" className="scroll-mt-20 bg-mint-50">
                <div className="container-page section">
                  <h2 id="calc-title" className="title mb-8">{calc('title')}</h2>
                  <Calculator />
                </div>
              </section>

              <div className="container-page section grid gap-12 lg:grid-cols-[1.4fr_1fr]">
                <section aria-labelledby="compare-title" className="min-w-0">
                  <h2 id="compare-title" className="text-2xl">{pub('compare')}</h2>
                  {/* A table on wide screens, stacked rows on phones: no sideways scrolling. */}
                  <table className="panel mt-4 hidden w-full overflow-hidden text-left text-sm sm:table">
                    <thead className="bg-mint-100"><tr>{[t('service'), t('base'), t('room'), t('bathroom')].map((h) => <th key={h} scope="col" className="px-4 py-3">{h}</th>)}</tr></thead>
                    <tbody className="divide-y divide-line">
                      {data.services.map((s) => (
                        <tr key={s.slug}>
                          <th scope="row" className="px-4 py-3.5 font-bold text-emerald-900">{name(s)}</th>
                          {[s.basePrice, s.pricePerRoom, s.pricePerBathroom].map((v, i) => <td key={i} className="whitespace-nowrap px-4 py-3.5 tabular-nums">{money(v)}</td>)}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <ul className="mt-4 space-y-3 sm:hidden">
                    {data.services.map((s) => (
                      <li key={s.slug} className="panel p-4">
                        <p className="font-bold text-emerald-900">{name(s)}</p>
                        <dl className="mt-2 space-y-1 text-sm">
                          {([[t('base'), s.basePrice], [t('room'), s.pricePerRoom], [t('bathroom'), s.pricePerBathroom]] as const).map(([label, value]) => (
                            <div key={label} className="flex justify-between gap-3"><dt className="text-muted">{label}</dt><dd className="font-semibold tabular-nums">{money(value)}</dd></div>
                          ))}
                        </dl>
                      </li>
                    ))}
                  </ul>
                </section>

                <section aria-labelledby="areas-title">
                  <h2 id="areas-title" className="text-2xl">{t('areasTitle')}</h2>
                  <div className="panel mt-4 p-4">
                    <label className="relative block">
                      <span className="sr-only">{pub('areaSearch')}</span>
                      <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
                      <input type="search" className="input !pl-10" placeholder={pub('areaSearch')} value={search} onChange={(e) => setSearch(e.target.value)} />
                    </label>
                    <ul className="mt-3 divide-y divide-line text-sm">
                      {shownAreas.map((a) => (
                        <li key={a.id} className="flex justify-between gap-3 py-2.5"><span>{name(a)}</span><span className="shrink-0 font-bold tabular-nums text-emerald-900">{a.surcharge ? `+${money(a.surcharge)}` : t('free')}</span></li>
                      ))}
                      {shownAreas.length === 0 && <li className="py-3 text-muted">{pub('noResults')}</li>}
                    </ul>
                    {!needle && data.areas.length > AREA_PREVIEW && (
                      <button type="button" className="btn btn-ghost mt-2 w-full" aria-expanded={all} onClick={() => setAll(!all)}>
                        {all ? pub('showLess') : pub('showAll', { count: data.areas.length })}
                      </button>
                    )}
                  </div>
                </section>
              </div>
            </>
          );
        }}
      </Query>
    </>
  );
}
