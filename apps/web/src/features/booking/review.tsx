'use client';
import type { BookingDetail } from '@saranjom/shared';
import { Star } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { type FormEvent, useState } from 'react';
import { Button } from '@/components/ui/button';
import { ErrorAlert } from '@/components/ui/feedback';
import { useToast } from '@/components/ui/toast';
import { TextArea } from '@/components/ui/form';
import { api } from '@/lib/api';
import { useBookingAction } from './use-booking';

const Stars = ({ n }: { n: number }) => (
  <span className="flex gap-1" aria-hidden>
    {[1, 2, 3, 4, 5].map((i) => <Star key={i} className={`size-5 ${i <= n ? 'fill-gold-400 text-gold-400' : 'text-line'}`} />)}
  </span>
);

export function Review({ booking, isCustomer }: { booking: BookingDetail; isCustomer: boolean }) {
  const t = useTranslations('booking');
  const cust = useTranslations('cust');
  const toast = useToast();
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [publishConsent, setPublishConsent] = useState(false);
  const send = useBookingAction(booking.id, async () => {
    await api(`/bookings/${booking.id}/review`, { method: 'POST', body: { rating, comment, publishConsent } });
    toast(cust('reviewSaved'));
  });

  if (booking.review) {
    return (
      <section className="card">
        <h2 className="mb-2 text-lg">{t('yourReview')}</h2>
        <Stars n={booking.review.rating} />
        <span className="sr-only">{t('stars', { n: booking.review.rating })}</span>
        {booking.review.comment && <p className="mt-2">{booking.review.comment}</p>}
      </section>
    );
  }
  if (!isCustomer || booking.status !== 'completed') return null;
  return (
    <form className="card space-y-3" onSubmit={(e: FormEvent) => { e.preventDefault(); send.mutate(); }}>
      <h2 className="text-lg">{t('reviewTitle')}</h2>
      <fieldset>
        <legend className="label">{t('rating')}</legend>
        <div className="flex gap-1">
          {[1, 2, 3, 4, 5].map((n) => (
            <label key={n} className="cursor-pointer rounded-lg p-1.5 focus-within:outline-2 focus-within:outline-gold-400">
              <input type="radio" name="rating" className="sr-only" checked={rating === n} onChange={() => setRating(n)} />
              <Star className={`size-8 ${n <= rating ? 'fill-gold-400 text-gold-400' : 'text-muted/40'}`} aria-hidden />
              <span className="sr-only">{t('stars', { n })}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <TextArea label={t('comment')} optional value={comment} maxLength={1000} onChange={(e) => setComment(e.target.value)} />
      <label className="flex min-h-11 cursor-pointer items-start gap-3 text-sm">
        <input type="checkbox" className="mt-0.5 size-5 shrink-0 accent-emerald-800" checked={publishConsent} onChange={(e) => setPublishConsent(e.target.checked)} />
        <span>{cust('publishConsent')}</span>
      </label>
      <ErrorAlert error={send.error} />
      <Button type="submit" busy={send.isPending} disabled={rating === 0}>{t('sendReview')}</Button>
    </form>
  );
}
