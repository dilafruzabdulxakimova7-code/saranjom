'use client';
import { BadgeCheck, Camera, ReceiptText } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { Photo } from '@/components/ui/photo';

/** Form on one side, what an account gives you on the other (wide screens only). */
export function AuthCard({ title, children }: { title: string; children: ReactNode }) {
  const t = useTranslations('pub');
  const shell = useTranslations('shell');
  const points = [[ReceiptText, t('authPoint1')], [BadgeCheck, t('authPoint2')], [Camera, t('authPoint3')]] as const;
  return (
    <div className="container-page py-8 sm:py-12">
      <div className="mx-auto grid max-w-5xl overflow-hidden rounded-[2rem] border border-line bg-white shadow-card lg:grid-cols-[0.95fr_1.05fr]">
        <aside className="relative isolate hidden min-h-[34rem] flex-col justify-end bg-emerald-950 p-9 text-white lg:flex">
          <Photo name="homeSofa" alt="" sizes="480px" className="absolute inset-0 -z-20 size-full" />
          <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-emerald-950 via-emerald-950/80 to-emerald-950/30" />
          <p className="text-3xl font-extrabold leading-tight tracking-tight">{shell('tagline')}</p>
          <ul className="mt-6 space-y-3">
            {points.map(([Icon, label]) => (
              <li key={label} className="flex items-center gap-3 text-sm font-semibold text-mint-100"><Icon className="size-5 shrink-0 text-gold-400" aria-hidden />{label}</li>
            ))}
          </ul>
        </aside>
        <div className="p-6 sm:p-10">
          <div className="mx-auto max-w-sm">
            <h1 className="mb-6 text-2xl sm:text-3xl">{title}</h1>
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
