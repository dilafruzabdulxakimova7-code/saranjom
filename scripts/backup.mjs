// Saves the application data (public tables and user accounts) to backups/<time>/data.sql.
// With --photos it also downloads the job photos and the cleaners’ identity documents. The table structure lives in supabase/migrations.
// Needs Docker (for pg_dump). Usage: npm run backup -- [--photos]
import { spawnSync } from 'node:child_process';
import { closeSync, mkdirSync, openSync, statSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { root, setting } from './lib/env.mjs';

const url = setting('DATABASE_URL');
const image = process.env.PG_IMAGE ?? 'postgres:17-alpine';
const folder = fileURLToPath(new URL(`backups/${new Date().toISOString().replace(/[:.]/g, '-')}/`, root));
mkdirSync(folder, { recursive: true });

const file = openSync(`${folder}data.sql`, 'w');
// The address is handed over in an environment variable so the password never shows in a process list.
const result = spawnSync(
  'docker',
  ['run', '--rm', '-e', 'DUMP_URL', '--add-host', 'host.docker.internal:host-gateway', '--entrypoint', 'sh', image, '-c',
    'pg_dump "$DUMP_URL" --data-only --no-owner --no-privileges --table="public.*" --table=auth.users --table=auth.identities'],
  { env: { ...process.env, DUMP_URL: url.replace(/@(127\.0\.0\.1|localhost):/, '@host.docker.internal:') }, stdio: ['ignore', file, 'inherit'] },
);
closeSync(file);
if (result.status !== 0 || statSync(`${folder}data.sql`).size === 0) throw new Error('Backup failed: pg_dump did not finish');

if (process.argv.includes('--photos')) {
  const { default: pg } = await import('pg');
  const { createClient } = await import('@supabase/supabase-js');
  const { storage } = createClient(setting('SUPABASE_URL'), setting('SUPABASE_SECRET_KEY'), { auth: { persistSession: false } });
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  for (const [name, bucket, table] of [['photos', 'booking-photos', 'booking_photos'], ['documents', 'cleaner-documents', 'cleaner_documents']]) {
    const { rows } = await db.query(`select storage_path from public.${table}`);
    for (const { storage_path: path } of rows) {
      const { data, error } = await storage.from(bucket).download(path);
      if (error) throw new Error(`Could not download from ${bucket}: ${error.message}`);
      const target = `${folder}${name}/${path}`;
      mkdirSync(target.slice(0, target.lastIndexOf('/')), { recursive: true });
      writeFileSync(target, Buffer.from(await data.arrayBuffer()));
    }
    console.log(`${name}: ${rows.length}`);
  }
  await db.end();
}
console.log(`backup written to ${folder}`);
