// Hosted demo mode: demo accounts in an internet-hosted Supabase project, with passwords that are NOT
// in the repository. It is on only when DEMO_HOSTED=yes AND three private passwords are supplied.
export const HOSTED = process.env.DEMO_HOSTED === 'yes';

const FILES = { admin: 'DEMO_ADMIN_PASSWORD', customer: 'DEMO_CUSTOMER_PASSWORD', cleaner: 'DEMO_CLEANER_PASSWORD' };
const PUBLISHED = ['Demo-Admin-2026', 'Demo-Mijoz-2026', 'Demo-Toza-2026'];

/** Passwords for the hosted demo, or the published local ones. Throws if a hosted password is weak or published. */
export function demoPasswords(env = process.env, hosted = HOSTED) {
  if (!hosted) return { admin: PUBLISHED[0], customer: PUBLISHED[1], cleaner: PUBLISHED[2] };
  const out = {};
  for (const [role, name] of Object.entries(FILES)) {
    const value = env[name];
    if (!value) throw new Error(`Hosted demo needs ${name} (a private password you choose).`);
    if (value.length < 12 || !/[A-Za-z]/.test(value) || !/\d/.test(value) || PUBLISHED.includes(value)) {
      throw new Error(`${name} must be at least 12 characters with letters and digits, and must not be a published demo password.`);
    }
    out[role] = value;
  }
  if (new Set(Object.values(out)).size !== 3) throw new Error('The three hosted demo passwords must differ from each other.');
  return out;
}
