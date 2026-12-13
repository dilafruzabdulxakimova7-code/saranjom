'use client';
import { Heart } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useFavorites } from './use-favorites';

/** Heart toggle; hidden from guests, who have nowhere to keep favourites. */
export function FavoriteButton({ slug, name, className = '' }: { slug: string; name: string; className?: string }) {
  const t = useTranslations('cust');
  const { slugs, toggle } = useFavorites();
  if (!slugs) return null;
  const on = slugs.includes(slug);
  return (
    <button type="button" aria-pressed={on} aria-label={t(on ? 'removeFavorite' : 'addFavorite', { name })} onClick={() => toggle.mutate({ slug, on: !on })}
      className={`grid size-11 place-items-center rounded-full bg-white/95 shadow-card transition-transform active:scale-95 ${className}`}>
      <Heart className={`size-5 ${on ? 'fill-danger text-danger' : 'text-emerald-900'}`} aria-hidden />
    </button>
  );
}
