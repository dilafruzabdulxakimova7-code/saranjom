import { computeQuote, type Quote } from '@saranjom/shared';
import type { Catalog } from '@/lib/catalog';
import type { Draft } from '@/lib/draft';

/** Preview only: the API recalculates and refuses the order if the figures differ. */
export function quoteFor(catalog: Catalog, draft: Draft, areaId = draft.areaId): { quote: Quote; serviceSlug: string; extraSlugs: string[] } | null {
  const service = catalog.services.find((s) => s.slug === draft.serviceSlug) ?? catalog.services[0];
  if (!service) return null;
  const extras = catalog.extras.filter((e) => draft.extraSlugs.includes(e.slug));
  const area = catalog.areas.find((a) => a.id === areaId);
  return {
    quote: computeQuote({ service, rooms: draft.rooms, bathrooms: draft.bathrooms, extras, areaSurcharge: area?.surcharge ?? 0 }),
    serviceSlug: service.slug,
    extraSlugs: extras.map((e) => e.slug),
  };
}
