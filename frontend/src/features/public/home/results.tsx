'use client';
import { MoveHorizontal } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Photo } from '@/components/ui/photo';

/** A before/after slider. A native range input drives it, so it works with touch, mouse and keyboard. */
function Compare() {
  const t = useTranslations('home');
  const [split, setSplit] = useState(50);
  return (
    <div className="relative select-none overflow-hidden rounded-panel bg-sand shadow-float">
      <Photo name="processAfter" sizes="(min-width: 1024px) 55vw, 100vw" className="aspect-[3/2] w-full" />
      <div className="absolute inset-0" style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}>
        <Photo name="processBefore" sizes="(min-width: 1024px) 55vw, 100vw" className="size-full" />
      </div>
      <span className="chip absolute left-3 top-3 bg-emerald-950/75 text-white">{t('before')}</span>
      <span className="chip absolute right-3 top-3 bg-gold-400 text-emerald-950">{t('after')}</span>
      <div aria-hidden className="absolute inset-y-0 w-0.5 bg-white" style={{ left: `${split}%` }}>
        <span className="absolute left-1/2 top-1/2 grid size-11 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white text-emerald-900 shadow-float">
          <MoveHorizontal className="size-5" />
        </span>
      </div>
      <input type="range" min={0} max={100} value={split} onChange={(e) => setSplit(Number(e.target.value))}
        aria-label={`${t('before')} / ${t('after')}`}
        className="absolute inset-0 size-full cursor-ew-resize appearance-none bg-transparent opacity-0 focus-visible:opacity-100 focus-visible:outline-4 [&::-webkit-slider-thumb]:h-full [&::-webkit-slider-thumb]:w-11 [&::-webkit-slider-thumb]:appearance-none" />
    </div>
  );
}

export function Results() {
  const t = useTranslations('home');
  return (
    <section aria-labelledby="result-title" className="bg-mint-50">
      <div className="container-page section grid gap-10 lg:grid-cols-[0.75fr_1.25fr] lg:items-center lg:gap-14">
        <div>
          <p className="eyebrow">{t('resultEyebrow')}</p>
          <h2 id="result-title" className="title mt-3">{t('resultTitle')}</h2>
          <p className="lead mt-4">{t('resultText')}</p>
          <p className="mt-6 text-sm font-semibold text-muted">{t('resultNote')}</p>
        </div>
        <Compare />
      </div>
    </section>
  );
}
