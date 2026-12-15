import { describe, expect, it } from 'vitest';
import { leavesAccount } from './switched-account';

describe('when cached data belongs to somebody else', () => {
  it('on sign-out', () => {
    expect(leavesAccount('SIGNED_OUT', 'a', null)).toBe(true);
  });

  it('when another person signs in without signing out first', () => {
    expect(leavesAccount('SIGNED_IN', 'a', 'b')).toBe(true);
  });

  it('not on the first session, a token refresh or signing in as the same person again', () => {
    expect(leavesAccount('INITIAL_SESSION', null, 'a')).toBe(false);
    expect(leavesAccount('SIGNED_IN', null, 'a')).toBe(false);
    expect(leavesAccount('TOKEN_REFRESHED', 'a', 'a')).toBe(false);
    expect(leavesAccount('SIGNED_IN', 'a', 'a')).toBe(false);
  });
});
