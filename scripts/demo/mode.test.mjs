import { describe, expect, it } from 'vitest';
import { demoPasswords } from './mode.mjs';

const one = 'Private-Demo-7741';

describe('demo passwords', () => {
  it('local: the published ones', () => {
    expect(demoPasswords({}, false).admin).toBe('Demo-Admin-2026');
  });
  it('hosted: one private password serves every role', () => {
    expect(demoPasswords({ DEMO_PASSWORD: one }, true)).toEqual({ admin: one, customer: one, cleaner: one });
  });
  it('hosted: a role password overrides the shared one', () => {
    expect(demoPasswords({ DEMO_PASSWORD: one, DEMO_ADMIN_PASSWORD: 'Admin-Private-5520' }, true)).toEqual({ admin: 'Admin-Private-5520', customer: one, cleaner: one });
  });
  it('hosted: refuses missing, short or published passwords', () => {
    expect(() => demoPasswords({}, true)).toThrow(/DEMO_PASSWORD/);
    expect(() => demoPasswords({ DEMO_PASSWORD: 'short1' }, true)).toThrow(/12 characters/);
    expect(() => demoPasswords({ DEMO_PASSWORD: 'Demo-Toza-2026' }, true)).toThrow(/published/);
  });
});
