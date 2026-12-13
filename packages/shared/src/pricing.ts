import type { QuoteLine } from './domain.js';

export interface PricedService {
  basePrice: number;
  pricePerRoom: number;
  pricePerBathroom: number;
  baseMinutes: number;
  minutesPerRoom: number;
  minutesPerBathroom: number;
}
export interface PricedExtra {
  slug: string;
  price: number;
  minutes: number;
}
export interface QuoteInput {
  service: PricedService;
  rooms: number;
  bathrooms: number;
  extras: PricedExtra[];
  areaSurcharge?: number;
}
export interface Quote {
  total: number;
  durationMinutes: number;
  lines: QuoteLine[];
}

export const LIMITS = { minRooms: 1, maxRooms: 20, minBathrooms: 0, maxBathrooms: 10 } as const;

function assertCount(value: number, min: number, max: number, name: string): void {
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new RangeError(`${name} must be an integer between ${min} and ${max}`);
  }
}

/** Single source of truth for prices: used for the live preview and, authoritatively, by the API. */
export function computeQuote({ service, rooms, bathrooms, extras, areaSurcharge = 0 }: QuoteInput): Quote {
  assertCount(rooms, LIMITS.minRooms, LIMITS.maxRooms, 'rooms');
  assertCount(bathrooms, LIMITS.minBathrooms, LIMITS.maxBathrooms, 'bathrooms');
  const unique = [...new Map(extras.map((e) => [e.slug, e])).values()];

  const lines: QuoteLine[] = [
    { code: 'base', amount: service.basePrice },
    { code: 'rooms', amount: rooms * service.pricePerRoom },
    { code: 'bathrooms', amount: bathrooms * service.pricePerBathroom },
    ...unique.map((e): QuoteLine => ({ code: 'extra', ref: e.slug, amount: e.price })),
    { code: 'area', amount: areaSurcharge },
  ];
  const visible = lines.filter((l) => l.code === 'base' || l.amount > 0);

  const minutes =
    service.baseMinutes +
    rooms * service.minutesPerRoom +
    bathrooms * service.minutesPerBathroom +
    unique.reduce((sum, e) => sum + e.minutes, 0);

  return {
    total: visible.reduce((sum, l) => sum + l.amount, 0),
    durationMinutes: Math.ceil(minutes / 15) * 15,
    lines: visible,
  };
}
