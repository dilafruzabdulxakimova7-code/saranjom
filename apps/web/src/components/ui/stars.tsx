import { Star } from 'lucide-react';

/** A read-only rating. The number is announced to screen readers. */
export function Stars({ value, className = 'size-5' }: { value: number; className?: string }) {
  return (
    <span className="inline-flex gap-0.5" role="img" aria-label={`${value}/5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} className={`${className} ${n <= Math.round(value) ? 'fill-gold-400 text-gold-400' : 'fill-sand text-line'}`} aria-hidden />
      ))}
    </span>
  );
}
