import { describe, expect, it } from 'vitest';
import { demoPasswords } from './mode.mjs';

const good = { DEMO_ADMIN_PASSWORD: 'Admin-Private-7741', DEMO_CUSTOMER_PASSWORD: 'Mijoz-Private-5520', DEMO_CLEANER_PASSWORD: 'Toza-Private-3398' };

describe('demo passwords', () => {
  it('local: the published ones', () => {
    expect(demoPasswords({}, false).admin).toBe('Demo-Admin-2026');
  });
  it('hosted: private ones from the environment', () => {
    expect(demoPasswords(good, true)).toEqual({ admin: good.DEMO_ADMIN_PASSWORD, customer: good.DEMO_CUSTOMER_PASSWORD, cleaner: good.DEMO_CLEANER_PASSWORD });
  });
  it('hosted: refuses missing, short, published or repeated passwords', () => {
    expect(() => demoPasswords({}, true)).toThrow(/DEMO_ADMIN_PASSWORD/);
    expect(() => demoPasswords({ ...good, DEMO_ADMIN_PASSWORD: 'short1' }, true)).toThrow(/12 characters/);
    expect(() => demoPasswords({ ...good, DEMO_CLEANER_PASSWORD: 'Demo-Toza-2026' }, true)).toThrow(/published/);
    expect(() => demoPasswords({ ...good, DEMO_CUSTOMER_PASSWORD: good.DEMO_ADMIN_PASSWORD }, true)).toThrow(/differ/);
  });
});
