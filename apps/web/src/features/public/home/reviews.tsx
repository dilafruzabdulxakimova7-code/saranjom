'use client';
import { useQuery } from '@tanstack/react-query';
import type { Testimonial } from '@saranjom/shared';
import { useTranslations } from 'next-intl';
import { Stars } from '@/components/ui/stars';
import { api } from '@/lib/api';

export function HomeReviews() {
  const t = useTranslations('home');
  // Real reviews only when the customer allowed it and an admin chose them; otherwise clearly marked samples.
  const real = useQuery({ queryKey: ['testimonials'], queryFn: () => api<Testimonial[]>('/public/testimonials'), retry: false, staleTime: 5 * 60_000 }).data ?? [];
  const sample = real.length === 0;
  const items = sample
    ? [1, 2, 3].map((n) => ({ comment: t(`sample${n as 1 | 2 | 3}`), rating: 5, name: '' }))
    : real.slice(0, 3);
  return (
    <section aria-labelledby="reviews-title" className="container-page section">
      <p className="eyebrow">{t('reviewsEyebrow')}</p>
      <h2 id="reviews-title" className="title mt-3">{t('reviewsTitle')}</h2>
      {sample && <p className="mt-3 max-w-2xl text-sm font-semibold text-muted">{t('reviewsSampleNote')}</p>}
      <ul className="mt-10 grid gap-5 md:grid-cols-3">
        {items.map((review, i) => (
          <li key={review.comment} className={`panel flex flex-col gap-4 p-6 ${i === 1 ? 'md:translate-y-6' : ''} ${sample ? 'border-dashed' : ''}`}>
            <Stars value={review.rating} />
            <blockquote className="flex-1 text-lg font-semibold leading-relaxed text-emerald-900">“{review.comment}”</blockquote>
            <p className="text-sm text-muted">{sample ? <span className="chip bg-gold-50 text-gold-700 ring-1 ring-gold-200">{t('sampleBadge')}</span> : review.name}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
