// Writes apps/api/.env and apps/web/.env.local for the local Supabase stack. Values are not printed.
import { execSync } from 'node:child_process';
import { existsSync, writeFileSync } from 'node:fs';
import { generateVAPIDKeys } from 'web-push';

const root = new URL('../', import.meta.url);
const raw = execSync('npx supabase status -o json', { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
const status = JSON.parse(raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1));
const vapid = generateVAPIDKeys();

const publishable = status.PUBLISHABLE_KEY ?? status.ANON_KEY;
const secret = status.SECRET_KEY ?? status.SERVICE_ROLE_KEY;
if (!publishable || !secret) throw new Error('Local Supabase keys not found. Is `npx supabase start` running?');

const files = {
  'apps/api/.env': `NODE_ENV=development
PORT=4000
SUPABASE_URL=${status.API_URL}
SUPABASE_SECRET_KEY=${secret}
DATABASE_URL=${status.DB_URL}
WEB_ORIGIN=http://localhost:3000,http://127.0.0.1:3000
PAYMENTS_TEST_MODE=true
VAPID_PUBLIC_KEY=${vapid.publicKey}
VAPID_PRIVATE_KEY=${vapid.privateKey}
`,
  'apps/web/.env.local': `NEXT_PUBLIC_API_URL=http://localhost:4000
NEXT_PUBLIC_SUPABASE_URL=${status.API_URL}
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=${publishable}
NEXT_PUBLIC_PAYMENTS_TEST_MODE=true
`,
};
const force = process.argv.includes('--force');
for (const [file, content] of Object.entries(files)) {
  if (existsSync(new URL(file, root)) && !force) console.log(`kept existing ${file} (use --force to overwrite)`);
  else {
    writeFileSync(new URL(file, root), content);
    console.log(`written ${file}`);
  }
}
