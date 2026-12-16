// Hosted demo mode: demo accounts in an internet-hosted Supabase project, with passwords that are NOT
// in the repository. It is on only when DEMO_HOSTED=yes AND three private passwords are supplied.
export const HOSTED = process.env.DEMO_HOSTED === 'yes';

const FILES = { admin: 'DEMO_ADMIN_PASSWORD', customer: 'DEMO_CUSTOMER_PASSWORD', cleaner: 'DEMO_CLEANER_PASSWORD' };
const PUBLISHED = ['Demo-Admin-2026', 'Demo-Mijoz-2026', 'Demo-Toza-2026'];

/**
 * Passwords for the hosted demo, or the published local ones. One private DEMO_PASSWORD serves every role;
 * a DEMO_<ROLE>_PASSWORD overrides it for that role. Throws if a password is missing, weak or published.
 */
export function demoPasswords(env = process.env, hosted = HOSTED) {
  if (!hosted) return { admin: PUBLISHED[0], customer: PUBLISHED[1], cleaner: PUBLISHED[2] };
  const out = {};
  for (const [role, name] of Object.entries(FILES)) {
    const used = env[name] ? name : 'DEMO_PASSWORD';
    const value = env[name] || env.DEMO_PASSWORD;
    if (!value) throw new Error('Hosted demo needs DEMO_PASSWORD (a private password you choose).');
    if (value.length < 12 || !/[A-Za-z]/.test(value) || !/\d/.test(value) || PUBLISHED.includes(value)) {
      throw new Error(`${used} must be at least 12 characters with letters and digits, and must not be a published demo password.`);
    }
    out[role] = value;
  }
  return out;
}
