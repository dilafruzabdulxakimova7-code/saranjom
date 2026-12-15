'use client';
import { ArrowRight, Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link } from '@/components/link';
import { Photo } from '@/components/ui/photo';

export function Accordion({ items }: { items: { q: string; a: string }[] }) {
  return (
    <div className="divide-y divide-line rounded-panel border border-line bg-white">
      {items.map((item) => (
        <details key={item.q} className="group px-5 sm:px-6">
          <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 py-3 font-bold text-emerald-900 [&::-webkit-details-marker]:hidden">
            {item.q}
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-mint-100 transition-transform duration-200 group-open:rotate-45"><Plus className="size-4" aria-hidden /></span>
          </summary>
          <p className="pb-5 text-muted">{item.a}</p>
        </details>
      ))}
    </div>
  );
}

export function useFaqItems(count = 7) {
  const t = useTranslations('faq');
  return Array.from({ length: count }, (_, i) => {
    const n = (i + 1) as 1 | 2 | 3 | 4 | 5 | 6 | 7;
    return { q: t(`q${n}`), a: t(`a${n}`) };
  });
}

export function HomeFaq() {
  const t = useTranslations('home');
  const items = useFaqItems(5);
  return (
    <section aria-labelledby="faq-title" className="bg-sand">
      <div className="container-page section grid gap-8 lg:grid-cols-[0.8fr_1.2fr] lg:gap-14">
        <div>
          <p className="eyebrow">{t('faqEyebrow')}</p>
          <h2 id="faq-title" className="title mt-3">{t('faqTitle')}</h2>
          <Link href="/faq" className="btn btn-outline mt-6">{t('faqMore')}<ArrowRight className="size-4" aria-hidden /></Link>
        </div>
        <Accordion items={items} />
      </div>
    </section>
  );
}

export function FinalCta() {
  const t = useTranslations('home');
  return (
    <section aria-labelledby="final-title" className="container-page section">
      <div className="relative isolate overflow-hidden rounded-[2rem] bg-emerald-950 px-6 py-14 text-center sm:px-12 sm:py-20">
        <Photo name="homeBright" alt="" sizes="(min-width: 1280px) 1216px, 100vw" className="absolute inset-0 -z-20 size-full opacity-55" />
        <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-emerald-950 via-emerald-950/75 to-emerald-950/45" />
        <h2 id="final-title" className="title mx-auto max-w-2xl !text-white">{t('finalTitle')}</h2>
        <p className="mx-auto mt-4 max-w-xl text-mint-100">{t('finalText')}</p>
        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <Link href="/book" className="btn btn-gold btn-lg">{t('ctaBook')}<ArrowRight className="size-5" aria-hidden /></Link>
          <Link href="/pricing" className="btn btn-light btn-lg">{t('ctaPrice')}</Link>
        </div>
      </div>
    </section>
  );
}
