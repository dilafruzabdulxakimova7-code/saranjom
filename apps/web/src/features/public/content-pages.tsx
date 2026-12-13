'use client';
import { useTranslations } from 'next-intl';
import { Link } from '@/components/link';
import { Alert } from '@/components/ui/feedback';
import { PageHeader } from '@/components/ui/page';
import { useCatalog } from '@/lib/catalog';

export function HowPage() {
  const t = useTranslations('how');
  const nav = useTranslations('nav');
  const hours = useCatalog().data?.booking.freeCancelHours ?? 12;
  return (
    <>
      <PageHeader title={t('title')} />
      <ol className="space-y-3">
        {([1, 2, 3, 4, 5] as const).map((n) => (
          <li key={n} className="card flex gap-4">
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-emerald-800 font-extrabold text-white">{n}</span>
            <div><h2 className="text-lg">{t(`s${n}t`)}</h2><p className="text-muted">{t(`s${n}`)}</p></div>
          </li>
        ))}
      </ol>
      <section className="mt-6 rounded-card bg-mint-100 p-5">
        <h2 className="text-lg">{t('cancelTitle')}</h2>
        <p className="mt-1">{t('cancelText', { hours })}</p>
      </section>
      <Link href="/book" className="btn btn-primary mt-6">{nav('book')}</Link>
    </>
  );
}

export function AboutPage() {
  const t = useTranslations('about');
  return (
    <>
      <PageHeader title={t('title')} />
      <div className="max-w-2xl space-y-3 text-lg"><p>{t('p1')}</p><p>{t('p2')}</p></div>
      <ul className="mt-8 grid gap-3 md:grid-cols-3">
        {([1, 2, 3] as const).map((n) => <li key={n} className="card"><h2 className="text-lg">{t(`v${n}t`)}</h2><p className="text-muted">{t(`v${n}`)}</p></li>)}
      </ul>
    </>
  );
}

export function FaqPage() {
  const t = useTranslations('faq');
  return (
    <>
      <PageHeader title={t('title')} />
      <div className="max-w-3xl space-y-2">
        {([1, 2, 3, 4, 5, 6, 7] as const).map((n) => (
          <details key={n} className="card group !p-0">
            <summary className="cursor-pointer list-none px-5 py-4 font-semibold marker:content-none">{t(`q${n}`)}</summary>
            <p className="px-5 pb-4 text-muted">{t(`a${n}`)}</p>
          </details>
        ))}
      </div>
    </>
  );
}

export function LegalPage({ kind }: { kind: 'privacy' | 'terms' }) {
  const t = useTranslations('legal');
  const prefix = kind === 'privacy' ? 'p' : 't';
  return (
    <article className="max-w-3xl">
      <PageHeader title={t(`${kind}Title`)} subtitle={t('updated')} />
      <Alert tone="info">{t('draft')}</Alert>
      {([1, 2, 3, 4] as const).map((n) => (
        <section key={n} className="mt-6">
          <h2 className="text-lg">{t(`${prefix}${n}t`)}</h2>
          <p className="mt-1">{t(`${prefix}${n}`)}</p>
        </section>
      ))}
    </article>
  );
}
