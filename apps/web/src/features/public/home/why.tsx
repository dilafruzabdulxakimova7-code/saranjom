'use client';
import { BadgeCheck, Camera, LayoutDashboard, ReceiptText, ShieldCheck } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Photo } from '@/components/ui/photo';
import { Reveal } from '@/components/ui/reveal';

export function Why() {
  const t = useTranslations('home');
  const items = [
    [BadgeCheck, t('why1'), t('why1Text')],
    [ReceiptText, t('why2'), t('why2Text')],
    [Camera, t('why3'), t('why3Text')],
    [ShieldCheck, t('why4'), t('why4Text')],
    [LayoutDashboard, t('why5'), t('why5Text')],
  ] as const;
  return (
    <section aria-labelledby="why-title" className="bg-sand">
      <div className="container-page section grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
        <div className="lg:sticky lg:top-24 lg:self-start">
          <p className="eyebrow">{t('whyEyebrow')}</p>
          <h2 id="why-title" className="title mt-3">{t('whyTitle')}</h2>
          <figure className="relative mt-8 overflow-hidden rounded-panel bg-white shadow-card">
            <Photo name="preparing" sizes="(min-width: 1024px) 40vw, 100vw" className="aspect-[3/2] w-full" />
            <figcaption className="chip absolute bottom-3 right-3 bg-emerald-950/70 text-white">{t('sample')}</figcaption>
          </figure>
        </div>
        <ul className="divide-y divide-line self-center">
          {items.map(([Icon, title, text], i) => (
            <Reveal as="li" key={title} delay={i * 50} className="flex gap-5 py-6 first:pt-0 last:pb-0">
              <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-white text-emerald-800 shadow-card"><Icon className="size-6" aria-hidden /></span>
              <div>
                <h3 className="text-xl">{title}</h3>
                <p className="mt-1.5 max-w-lg text-muted">{text}</p>
              </div>
            </Reveal>
          ))}
        </ul>
      </div>
    </section>
  );
}
