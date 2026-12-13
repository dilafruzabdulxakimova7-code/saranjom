'use client';
import { ArrowRight, CalendarClock, ClipboardCheck, ListChecks, type LucideIcon, MailCheck, Search, Sparkles, Star, UserCheck } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Link } from '@/components/link';
import { Alert, EmptyState } from '@/components/ui/feedback';
import { PageHero } from '@/components/ui/page-hero';
import { Photo } from '@/components/ui/photo';
import { Reveal } from '@/components/ui/reveal';
import { useCatalog } from '@/lib/catalog';
import type { PhotoKey } from '@/lib/photos';
import { Accordion, useFaqItems } from './home/faq-and-cta';

export function HowPage() {
  const t = useTranslations('how');
  const pub = useTranslations('pub');
  const home = useTranslations('home');
  const nav = useTranslations('nav');
  const hours = useCatalog().data?.booking.freeCancelHours ?? 12;
  const steps: [1 | 2 | 3 | 4 | 5, LucideIcon, PhotoKey | null][] = [
    [1, ListChecks, 'homeBright'], [2, CalendarClock, null], [3, MailCheck, null], [4, UserCheck, 'preparing'], [5, Star, 'processAfter'],
  ];
  return (
    <>
      <PageHero crumb={t('title')} title={t('title')} lead={pub('howLead')} photo="windowClean">
        <Link href="/book" className="btn btn-primary">{nav('book')}<ArrowRight className="size-4" aria-hidden /></Link>
      </PageHero>

      <ol className="container-page section">
        {steps.map(([n, Icon, photo], i) => (
          <Reveal as="li" key={n} className="relative grid gap-4 pb-10 pl-20 last:pb-0 lg:grid-cols-2 lg:items-start lg:gap-16 lg:pl-24">
            {i < steps.length - 1 && <span aria-hidden className="absolute bottom-0 left-7 top-14 w-px bg-line lg:left-8 lg:top-16" />}
            <span className="absolute left-0 top-0 grid size-14 place-items-center rounded-2xl bg-emerald-900 text-gold-400 shadow-card lg:size-16">
              <Icon className="size-6" aria-hidden />
            </span>
            <div>
              <p className="text-sm font-extrabold text-gold-600">{String(n).padStart(2, '0')}</p>
              <h2 className="mt-1 text-2xl">{t(`s${n}t`)}</h2>
              <p className="mt-2 max-w-md text-muted">{t(`s${n}`)}</p>
            </div>
            {photo && (
              <figure className="relative overflow-hidden rounded-panel bg-sand shadow-card">
                <Photo name={photo} alt="" sizes="(min-width: 1024px) 40vw, 80vw" className="aspect-[16/9] w-full" />
                <figcaption className="chip absolute bottom-2 right-2 bg-emerald-950/70 text-white">{home('sample')}</figcaption>
              </figure>
            )}
          </Reveal>
        ))}
      </ol>

      <section aria-labelledby="cleaner-side" className="bg-emerald-900">
        <div className="container-page section">
          <h2 id="cleaner-side" className="title max-w-2xl !text-white">{pub('cleanerSide')}</h2>
          <ul className="mt-10 grid gap-4 md:grid-cols-3">
            {([[1, ClipboardCheck], [2, CalendarClock], [3, Sparkles]] as const).map(([n, Icon]) => (
              <li key={n} className="rounded-panel border border-white/15 bg-white/5 p-6">
                <Icon className="size-7 text-gold-400" aria-hidden />
                <h3 className="mt-4 text-lg !text-white">{pub(`cs${n}`)}</h3>
                <p className="mt-2 text-sm text-mint-200">{pub(`cs${n}Text`)}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <div className="container-page section">
        <section className="rounded-panel bg-gold-50 p-6 ring-1 ring-gold-200 sm:p-8">
          <h2 className="text-2xl">{t('cancelTitle')}</h2>
          <p className="mt-2 max-w-3xl text-muted">{t('cancelText', { hours })}</p>
        </section>
      </div>
    </>
  );
}

export function AboutPage() {
  const t = useTranslations('about');
  const pub = useTranslations('pub');
  const home = useTranslations('home');
  const catalog = useCatalog().data;
  // Only facts the platform can back up: they come from its own catalog and rules.
  const facts = [
    [catalog?.services.length, home('statServices')],
    [catalog?.areas.length, home('statAreas')],
    [catalog?.booking.freeCancelHours, home('statCancel')],
  ] as const;
  return (
    <>
      <PageHero crumb={t('title')} title={t('title')} lead={pub('aboutLead')} photo="heroTeam" />

      <div className="container-page section grid gap-10 lg:grid-cols-[1.2fr_0.8fr] lg:gap-16">
        <div className="space-y-5 text-xl font-semibold leading-relaxed text-emerald-900">
          <p>{t('p1')}</p>
          <p className="text-muted">{t('p2')}</p>
        </div>
        <dl className="grid gap-3 self-start">
          {facts.map(([value, label]) => (
            <div key={label} className="panel flex flex-col-reverse p-5">
              <dt className="text-sm font-semibold text-muted">{label}</dt>
              <dd className="text-4xl font-extrabold tabular-nums text-emerald-900">{value ?? '—'}</dd>
            </div>
          ))}
        </dl>
      </div>

      <section aria-labelledby="principles-title" className="bg-sand">
        <div className="container-page section">
          <h2 id="principles-title" className="title">{pub('principles')}</h2>
          <ul className="mt-10 grid gap-5 lg:grid-cols-3">
            {([1, 2, 3] as const).map((n) => (
              <li key={n} className="panel p-7">
                <span aria-hidden className="text-5xl font-extrabold text-gold-400">{n}</span>
                <h3 className="mt-3 text-2xl">{t(`v${n}t`)}</h3>
                <p className="mt-2 text-muted">{t(`v${n}`)}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </>
  );
}

export function FaqPage() {
  const t = useTranslations('faq');
  const pub = useTranslations('pub');
  const items = useFaqItems();
  const [search, setSearch] = useState('');
  const needle = search.trim().toLocaleLowerCase();
  const shown = items.filter((item) => !needle || `${item.q} ${item.a}`.toLocaleLowerCase().includes(needle));
  return (
    <>
      <PageHero crumb={t('title')} title={t('title')}>
        <label className="relative block max-w-md">
          <span className="sr-only">{pub('faqSearch')}</span>
          <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <input type="search" className="input !rounded-full !pl-10" placeholder={pub('faqSearch')} value={search} onChange={(e) => setSearch(e.target.value)} />
        </label>
      </PageHero>
      <div className="container-page section grid gap-8 lg:grid-cols-[1.5fr_0.5fr] lg:gap-12">
        <div>
          {shown.length ? <Accordion items={shown} /> : <EmptyState title={pub('noResults')} hint={pub('noResultsText')} />}
        </div>
        <aside className="h-fit rounded-panel bg-mint-100 p-6 lg:sticky lg:top-24">
          <h2 className="text-xl">{pub('faqAsk')}</h2>
          <p className="mt-2 text-sm text-muted">{pub('faqAskText')}</p>
          <Link href="/contact" className="btn btn-primary mt-4 w-full">{pub('faqAskCta')}</Link>
        </aside>
      </div>
    </>
  );
}

export function LegalPage({ kind }: { kind: 'privacy' | 'terms' }) {
  const t = useTranslations('legal');
  const pub = useTranslations('pub');
  const prefix = kind === 'privacy' ? 'p' : 't';
  const title = t(`${kind}Title`);
  return (
    <>
      <PageHero crumb={title} title={title} lead={t('updated')} />
      <div className="container-page grid gap-10 py-10 lg:grid-cols-[16rem_minmax(0,1fr)]">
        <nav aria-label={pub('toc')} className="h-fit lg:sticky lg:top-24">
          <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-muted">{pub('toc')}</p>
          <ol className="mt-2 space-y-1">
            {([1, 2, 3, 4] as const).map((n) => (
              <li key={n}><a href={`#s${n}`} className="inline-flex min-h-11 items-center font-semibold text-emerald-900 underline-offset-4 hover:underline">{n}. {t(`${prefix}${n}t`)}</a></li>
            ))}
          </ol>
        </nav>
        <article className="max-w-3xl">
          <Alert tone="info">{t('draft')}</Alert>
          {([1, 2, 3, 4] as const).map((n) => (
            <section key={n} id={`s${n}`} className="scroll-mt-24 border-b border-line py-7 last:border-0">
              <h2 className="text-xl">{n}. {t(`${prefix}${n}t`)}</h2>
              <p className="mt-2 leading-relaxed text-muted">{t(`${prefix}${n}`)}</p>
            </section>
          ))}
        </article>
      </div>
    </>
  );
}
