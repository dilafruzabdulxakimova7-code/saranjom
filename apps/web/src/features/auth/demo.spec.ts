import { describe, expect, it } from 'vitest';
import { demoAccounts } from './demo';

const local = { enabled: 'true', supabaseUrl: 'http://127.0.0.1:54321', passwords: { customer: 'c', cleaner: 'k', admin: 'a' } };

describe('demo sign-in buttons', () => {
  it('offer the three roles, each with its own account and cabinet', () => {
    expect(demoAccounts(local)).toEqual([
      { role: 'customer', email: 'mijoz.demo@example.com', password: 'c', home: '/account' },
      { role: 'cleaner', email: 'tozalovchi.demo@example.com', password: 'k', home: '/cleaner' },
      { role: 'admin', email: 'admin.demo@example.com', password: 'a', home: '/admin' },
    ]);
  });

  it('are absent unless switched on', () => {
    expect(demoAccounts({ ...local, enabled: undefined })).toEqual([]);
    expect(demoAccounts({ ...local, enabled: 'false' })).toEqual([]);
  });

  it('are absent on a hosted Supabase, even if the switch leaked into a real build', () => {
    for (const supabaseUrl of ['https://abcd.supabase.co', 'https://localhost.example.com', 'https://127.0.0.1.example.com', 'not an address', '']) {
      expect(demoAccounts({ ...local, supabaseUrl }), supabaseUrl).toEqual([]);
    }
  });

  it('skip a role that has no password set', () => {
    expect(demoAccounts({ ...local, passwords: { customer: 'c' } }).map((a) => a.role)).toEqual(['customer']);
  });
});
