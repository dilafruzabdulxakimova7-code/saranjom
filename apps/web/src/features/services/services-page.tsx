'use client';
import { Check, Search } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { EmptyState } from '@/components/ui/feedback';
import { PageHero } from '@/components/ui/page-hero';
import { Query } from '@/components/ui/query';
import { useCatalog } from '@/lib/catalog';
import { useFormat, useLocalized } from '@/lib/format';
import { ServiceCard, startingHours, startingPrice } from './service-card';

type Sort = 'default' | 'cheap' | 'fast';

export function ServicesPage() {
  const t = useTranslations('services');
  const pub = useTranslations('pub');
  const name = useLocalized();
  const { money } = useFormat();
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<Sort>('default');
  const sorts: [Sort, string][] = [['default', pub('sortDefault')], ['cheap', pub('sortCheap')], ['fast', pub('sortFast')]];

  return (
    <>
      <PageHero crumb={t('title')} title={t('title')} lead={t('subtitle')} photo="homeSofa" />
      <Query query={useCatalog()}>
        {({ services, extras }) => {
          const needle = search.trim().toLocaleLowerCase();
          const shown = services
            .filter((s) => !needle || `${name(s)} ${name(s, 'description')}`.toLocaleLowerCase().includes(needle))
            .sort((a, b) => (sort === 'cheap' ? startingPrice(a) - startingPrice(b) : sort === 'fast' ? startingHours(a) - startingHours(b) : a.sort - b.sort));
          return (
            <>
              <div className="container-page py-10 sm:py-14">
                <div className="mb-7 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <label className="relative sm:w-80">
                    <span className="sr-only">{pub('search')}</span>
                    <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
                    <input type="search" className="input !rounded-full !pl-10" placeholder={pub('search')} value={search} onChange={(e) => setSearch(e.target.value)} />
                  </label>
                  <div role="group" aria-label={pub('sort')} className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0">
                    {sorts.map(([value, label]) => (
                      <button key={value} type="button" aria-pressed={sort === value} onClick={() => setSort(value)}
                        className={`btn btn-sm shrink-0 ${sort === value ? 'btn-primary' : 'btn-outline'}`}>{label}</button>
                    ))}
                  </div>
                </div>
                {shown.length === 0 ? (
                  <EmptyState title={services.length === 0 ? t('empty') : pub('noResults')}>
                    {search && <button type="button" className="btn btn-outline" onClick={() => setSearch('')}>{pub('clear')}</button>}
                  </EmptyState>
                ) : (
                  <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                    {shown.map((service) => <li key={service.slug}><ServiceCard service={service} /></li>)}
                  </ul>
                )}
              </div>
              <section aria-labelledby="extras-title" className="bg-sand">
                <div className="container-page section grid gap-8 lg:grid-cols-[0.8fr_1.2fr] lg:gap-14">
                  <div>
                    <h2 id="extras-title" className="title">{pub('extrasTitle')}</h2>
                    <p className="lead mt-3">{pub('extrasText')}</p>
                  </div>
                  <ul className="grid gap-3 self-center sm:grid-cols-2">
                    {extras.map((extra) => (
                      <li key={extra.slug} className="flex items-center gap-3 rounded-2xl bg-white p-4 shadow-xs">
                        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-mint-100 text-emerald-800"><Check className="size-4" aria-hidden /></span>
                        <span className="flex-1 font-bold text-emerald-900">{name(extra)}</span>
                        <span className="shrink-0 text-sm font-semibold tabular-nums text-muted">+{money(extra.price)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </section>
            </>
          );
        }}
      </Query>
    </>
  );
}
