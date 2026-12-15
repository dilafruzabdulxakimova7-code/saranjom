// One-click sign-in for the local demo. The buttons do an ordinary password sign-in with accounts
// that `npm run demo:seed` creates: nothing is bypassed. They exist only when the build was told to
// show them AND Supabase runs on this computer, so a hosted site can never offer them.
import type { Role } from '@saranjom/shared';

export interface DemoAccount {
  role: Role;
  email: string;
  password: string;
  home: string;
}

const ACCOUNTS = [
  { role: 'customer', email: 'mijoz.demo@example.com', home: '/account' },
  { role: 'cleaner', email: 'tozalovchi.demo@example.com', home: '/cleaner' },
  { role: 'admin', email: 'admin.demo@example.com', home: '/admin' },
] as const;

const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost', '[::1]']);

function onThisComputer(address: string): boolean {
  try {
    return LOCAL_HOSTS.has(new URL(address).hostname);
  } catch {
    return false;
  }
}

export function demoAccounts(env: { enabled: string | undefined; supabaseUrl: string; passwords: Partial<Record<Role, string>> }): DemoAccount[] {
  if (env.enabled !== 'true' || !onThisComputer(env.supabaseUrl)) return [];
  return ACCOUNTS.flatMap(({ role, email, home }) => {
    const password = env.passwords[role];
    return password ? [{ role, email, password, home }] : [];
  });
}
