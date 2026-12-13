'use client';
import { useLocale } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { LogoMark } from '@/components/layout/logo';
import { type PhotoKey, photos } from '@/lib/photos';

interface Props {
  name: PhotoKey;
  /** CSS `sizes`: how wide the picture is drawn, so the browser picks the smallest file that fits. */
  sizes?: string;
  className?: string;
  /** Above the fold: load at once. */
  priority?: boolean;
  /** Pass an empty string for purely decorative use. */
  alt?: string;
}

/** A bundled photo in AVIF/WebP with a blurred placeholder and a calm fallback if it cannot load. */
export function Photo({ name, sizes = '100vw', className = '', priority, alt }: Props) {
  const locale = useLocale();
  const photo = photos[name];
  const [failed, setFailed] = useState(false);
  const ref = useRef<HTMLImageElement>(null);
  // An error that happened before React attached its handler.
  useEffect(() => {
    const image = ref.current;
    if (image?.complete && image.naturalWidth === 0) setFailed(true);
  }, []);
  const label = alt ?? photo[locale === 'ru' ? 'ru' : 'uz'];
  const set = (ext: string) => photo.widths.map((w) => `/images/${photo.name}-${w}.${ext} ${w}w`).join(', ');

  if (failed) {
    return (
      <div role={label ? 'img' : undefined} aria-label={label || undefined} aria-hidden={label ? undefined : true}
        className={`grid place-items-center bg-gradient-to-br from-mint-100 to-sand ${className}`}>
        <LogoMark className="size-14 opacity-40" />
      </div>
    );
  }
  return (
    <picture className="contents">
      {/* Hidden: with `contents` on the picture they would otherwise take gaps in a flex or grid row. */}
      <source className="hidden" type="image/avif" srcSet={set('avif')} sizes={sizes} />
      <source className="hidden" type="image/webp" srcSet={set('webp')} sizes={sizes} />
      <img
        ref={ref}
        src={`/images/${photo.name}-${photo.widths[0]}.webp`}
        width={photo.width}
        height={photo.height}
        alt={label}
        loading={priority ? 'eager' : 'lazy'}
        fetchPriority={priority ? 'high' : undefined}
        decoding="async"
        onError={() => setFailed(true)}
        className={`bg-cover bg-center object-cover ${className}`}
        style={{ backgroundImage: `url("${photo.blur}")` }}
      />
    </picture>
  );
}
