'use client';
import { CalendarClock, ListChecks, Sparkles, Star, UserCheck } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Reveal } from '@/components/ui/reveal';

/** Five connected steps: a row on wide screens, a timeline on phones. */
export function How() {
  const t = useTranslations('home');
  const steps = [ListChecks, CalendarClock, UserCheck, Sparkles, Star];
  return (
    <section aria-labelledby="how-title" className="bg-emerald-900 text-white">
      <div className="container-page section">
        <p className="eyebrow !text-gold-400">{t('howEyebrow')}</p>
        <h2 id="how-title" className="title mt-3 max-w-2xl !text-white">{t('howTitle')}</h2>
        <ol className="mt-12 grid gap-0 lg:grid-cols-5 lg:gap-4">
          {steps.map((Icon, i) => {
            const n = (i + 1) as 1 | 2 | 3 | 4 | 5;
            return (
              <Reveal as="li" key={n} delay={i * 80} className="relative flex gap-5 pb-9 last:pb-0 lg:block lg:pb-0">
                {i < 4 && <span aria-hidden className="absolute left-7 top-14 h-[calc(100%-3.5rem)] w-px bg-white/20 lg:left-14 lg:top-7 lg:h-px lg:w-[calc(100%-2.5rem)]" />}
                <span className="relative grid size-14 shrink-0 place-items-center rounded-2xl border border-white/15 bg-white/10 text-gold-400">
                  <Icon className="size-6" aria-hidden />
                  <span className="absolute -right-2 -top-2 grid size-6 place-items-center rounded-full bg-gold-400 text-xs font-extrabold text-emerald-950">{n}</span>
                </span>
                <div className="lg:mt-5 lg:pr-3">
                  <h3 className="text-lg !text-white">{t(`how${n}`)}</h3>
                  <p className="mt-1.5 text-sm text-mint-200">{t(`how${n}Text`)}</p>
                </div>
              </Reveal>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
