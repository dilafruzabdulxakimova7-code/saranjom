'use client';
import { BadgeCheck, Camera, ReceiptText } from 'lucide-react';
import { motion } from 'motion/react';
import { useTranslations } from 'next-intl';
import { Link } from '@/components/link';
import { Calculator } from '@/features/pricing/calculator';
import { ServiceGrid } from '@/features/services/service-grid';

export function Home() {
  const t = useTranslations('home');
  const trust = [
    [BadgeCheck, t('trust1Title'), t('trust1Text')],
    [ReceiptText, t('trust2Title'), t('trust2Text')],
    [Camera, t('trust3Title'), t('trust3Text')],
  ] as const;
  return (
    <>
      <section className="relative overflow-hidden bg-emerald-900 text-white">
        <div aria-hidden className="absolute -right-24 -top-24 size-96 rounded-full bg-emerald-600/30 blur-3xl" />
        <div aria-hidden className="absolute -bottom-32 -left-20 size-80 rounded-full bg-gold-400/20 blur-3xl" />
        <motion.div initial={{ y: 12 }} animate={{ y: 0 }} transition={{ duration: 0.45, ease: 'easeOut' }} className="container-page relative py-14 sm:py-20">
          <p className="chip bg-gold-400 text-emerald-950">{t('badge')}</p>
          <h1 className="mt-4 max-w-2xl text-4xl !text-white sm:text-5xl">{t('title')}</h1>
          <p className="mt-4 max-w-xl text-lg text-mint-100">{t('subtitle')}</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <a href="#calculator" className="btn btn-gold">{t('ctaBook')}</a>
            <Link href="/services" className="btn border border-white/30 text-white hover:bg-white/10">{t('ctaServices')}</Link>
          </div>
        </motion.div>
      </section>

      <div className="container-page">
        <ul className="relative -mt-6 grid gap-3 md:grid-cols-3">
          {trust.map(([Icon, title, text]) => (
            <li key={title} className="card flex gap-3">
              <Icon className="size-6 shrink-0 text-emerald-600" aria-hidden />
              <div><h2 className="text-base">{title}</h2><p className="text-sm text-muted">{text}</p></div>
            </li>
          ))}
        </ul>

        <section className="pt-14">
          <h2 className="text-2xl sm:text-3xl">{t('servicesTitle')}</h2>
          <p className="mb-6 mt-1 text-muted">{t('servicesText')}</p>
          <ServiceGrid />
        </section>

        <section id="calculator" className="scroll-mt-20 pt-14">
          <h2 className="mb-6 text-2xl sm:text-3xl">{t('ctaBook')}</h2>
          <Calculator />
        </section>

        <section className="pt-14">
          <h2 className="mb-6 text-2xl sm:text-3xl">{t('howTitle')}</h2>
          <ol className="grid gap-3 md:grid-cols-3">
            {([1, 2, 3] as const).map((n) => (
              <li key={n} className="card">
                <span className="grid size-9 place-items-center rounded-full bg-emerald-800 font-extrabold text-white">{n}</span>
                <h3 className="mt-3">{t(`step${n}Title`)}</h3>
                <p className="mt-1 text-sm text-muted">{t(`step${n}Text`)}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="mt-14 flex flex-wrap items-center justify-between gap-4 rounded-card bg-mint-100 p-6 sm:p-8">
          <div><h2 className="text-xl">{t('becomeTitle')}</h2><p className="text-muted">{t('becomeText')}</p></div>
          <Link href="/account/become-cleaner" className="btn btn-primary">{t('becomeCta')}</Link>
        </section>
      </div>
    </>
  );
}
