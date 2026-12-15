'use client';
import { type Service } from '@saranjom/shared';
import { ArrowUpRight, Clock } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link } from '@/components/link';
import { Photo } from '@/components/ui/photo';
import { FavoriteButton } from '@/features/favorites/favorite-button';
import { type PhotoKey, photos } from '@/lib/photos';
import { useFormat, useLocalized } from '@/lib/format';

const BY_SLUG: Record<string, PhotoKey> = {
  standard: 'serviceStandard',
  deep: 'serviceDeep',
  'after-renovation': 'serviceRenovation',
  'move-in-out': 'serviceMove',
  office: 'serviceOffice',
};

/** The picture chosen by an admin, else one that suits the built-in services. */
export function photoFor(service: { slug: string; imageKey?: string | null }): PhotoKey {
  if (service.imageKey && service.imageKey in photos) return service.imageKey as PhotoKey;
  return BY_SLUG[service.slug] ?? 'serviceOther';
}

/** Shortest and cheapest realistic order: one room, no extras. */
export const startingPrice = (s: Service) => s.basePrice + s.pricePerRoom;
export const startingHours = (s: Service) => Math.round(((s.baseMinutes + s.minutesPerRoom) / 60) * 10) / 10;

export function ServiceCard({ service, featured = false, sizes }: { service: Service; featured?: boolean; sizes?: string }) {
  const t = useTranslations('home');
  const name = useLocalized();
  const { money } = useFormat();
  return (
    <article className={`group panel card-link relative flex h-full flex-col overflow-hidden ${featured ? 'lg:min-h-full' : ''}`}>
      <div className={`relative overflow-hidden bg-sand ${featured ? 'aspect-[4/3] lg:aspect-auto lg:min-h-80 lg:flex-1' : 'aspect-[16/10]'}`}>
        <Photo name={photoFor(service)} alt="" sizes={sizes ?? '(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw'}
          className="absolute inset-0 size-full transition-transform duration-500 ease-out group-hover:scale-[1.04]" />
        <span className="chip absolute left-3 top-3 bg-white/92 text-emerald-900 shadow-xs">
          <Clock className="size-3.5" aria-hidden />{t('hours', { hours: startingHours(service) })}
        </span>
        <FavoriteButton slug={service.slug} name={name(service)} className="absolute right-3 top-3 z-10" />
      </div>
      <div className={`flex flex-col gap-2 p-5 ${featured ? '' : 'flex-1'}`}>
        <h3 className={featured ? 'text-2xl' : 'text-lg'}>{name(service)}</h3>
        <p className={`text-sm text-muted ${featured ? 'max-w-lg' : 'line-clamp-2 flex-1'}`}>{name(service, 'description')}</p>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
          <p>
            <span className="block whitespace-nowrap text-xl font-extrabold tabular-nums text-emerald-900">{money(startingPrice(service))}</span>
            <span className="text-xs font-semibold text-muted">{t('from')}</span>
          </p>
          {/* Stretched link: the whole card is clickable, with one accessible name. */}
          <Link href={`/services/details/?slug=${service.slug}`} className="btn btn-outline btn-sm after:absolute after:inset-0">
            {t('details')}<span className="sr-only">: {name(service)}</span>
            <ArrowUpRight className="size-4" aria-hidden />
          </Link>
        </div>
      </div>
    </article>
  );
}
