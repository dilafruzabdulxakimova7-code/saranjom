import { describe, expect, it } from 'vitest';
import { isAlreadyRegistered } from './sign-up';

describe('isAlreadyRegistered', () => {
  it('recognises the errors Supabase sends for a taken address', () => {
    expect(isAlreadyRegistered({ code: 'user_already_exists' })).toBe(true);
    expect(isAlreadyRegistered({ code: 'email_exists' })).toBe(true);
  });

  it('leaves every other outcome to the normal handling', () => {
    expect(isAlreadyRegistered(null)).toBe(false);
    expect(isAlreadyRegistered({ code: 'weak_password' })).toBe(false);
    expect(isAlreadyRegistered({})).toBe(false);
  });
});
