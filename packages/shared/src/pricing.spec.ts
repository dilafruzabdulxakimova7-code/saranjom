import { describe, expect, it } from 'vitest';
import { computeQuote } from './pricing.js';

const service = { basePrice: 100_000, pricePerRoom: 40_000, pricePerBathroom: 30_000, baseMinutes: 60, minutesPerRoom: 30, minutesPerBathroom: 30 };
const oven = { slug: 'oven', price: 40_000, minutes: 30 };
const fridge = { slug: 'fridge', price: 40_000, minutes: 20 };

describe('computeQuote', () => {
  it('adds base, rooms, bathrooms, extras and area surcharge', () => {
    const quote = computeQuote({ service, rooms: 2, bathrooms: 1, extras: [oven], areaSurcharge: 10_000 });
    expect(quote.total).toBe(100_000 + 80_000 + 30_000 + 40_000 + 10_000);
    expect(quote.lines.map((l) => l.code)).toEqual(['base', 'rooms', 'bathrooms', 'extra', 'area']);
    expect(quote.lines.reduce((sum, l) => sum + l.amount, 0)).toBe(quote.total);
  });

  it('rounds duration up to 15 minutes', () => {
    expect(computeQuote({ service, rooms: 1, bathrooms: 0, extras: [fridge] }).durationMinutes).toBe(120);
  });

  it('omits empty lines', () => {
    expect(computeQuote({ service, rooms: 1, bathrooms: 0, extras: [] }).lines.map((l) => l.code)).toEqual(['base', 'rooms']);
  });

  it.each([
    [0, 1],
    [21, 1],
    [1, -1],
    [1, 11],
    [1.5, 1],
  ])('rejects rooms=%s bathrooms=%s', (rooms, bathrooms) => {
    expect(() => computeQuote({ service, rooms, bathrooms, extras: [] })).toThrow(RangeError);
  });

  it('counts a duplicated extra once', () => {
    expect(computeQuote({ service, rooms: 1, bathrooms: 0, extras: [oven, oven] }).total).toBe(180_000);
  });
});
