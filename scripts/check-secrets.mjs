// Fails if a file that git would commit holds a secret: known key shapes, or a value from a local .env file.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('..', import.meta.url)));
const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '-z'], { encoding: 'utf8' })
  .split('\0')
  .filter((file) => file && existsSync(file));

const patterns = [
  ['Supabase secret key', /sb_secret_[A-Za-z0-9_-]{20,}/],
  ['JWT', /eyJ[A-Za-z0-9_-]{20,}\.eyJ[A-Za-z0-9_-]{20,}\./],
  ['private key block', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
];
// Local values that must never be copied into the repository. Public settings are not listed.
const secretNames = ['SUPABASE_SECRET_KEY', 'VAPID_PRIVATE_KEY', 'PAYMENTS_WEBHOOK_SECRET', 'SUPABASE_JWT_SECRET'];
for (const env of ['apps/api/.env', '.env']) {
  if (!existsSync(env)) continue;
  for (const line of readFileSync(env, 'utf8').split('\n')) {
    const [, name, value] = /^([A-Z_]+)=(.+)$/.exec(line.trim()) ?? [];
    if (secretNames.includes(name) && value.length >= 12) {
      patterns.push([`value of ${name} from ${env}`, new RegExp(value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))]);
    }
  }
}

const found = [];
for (const file of files) {
  const text = readFileSync(file, 'utf8');
  for (const [label, pattern] of patterns) if (pattern.test(text)) found.push(`${file}: ${label}`);
  if (/(^|\/)\.env(\.(?!example$)[^/]*)?$/.test(file)) found.push(`${file}: env file must not be committed`);
}
if (found.length > 0) {
  console.error(found.join('\n'));
  process.exit(1);
}
console.log(`no secrets in ${files.length} files`);
