// Proves a backup can be restored: takes one, loads it into an empty throwaway database next to the
// local one and compares row counts. Runs only against the local Supabase.
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { isLocal, root, setting } from './lib/env.mjs';

if (!isLocal(setting('DATABASE_URL'))) throw new Error('The restore test runs only against the local database');

const container = 'supabase_db_saranjom';
const scratch = 'saranjom_restore_check';
const docker = (args, input) => execFileSync('docker', ['exec', '-i', container, ...args], { input, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, stdio: ['pipe', 'pipe', 'pipe'] });
const psql = (database, args, input) => docker(['psql', '-U', 'postgres', '-d', database, '-v', 'ON_ERROR_STOP=1', '-qAt', ...args], input);

const counts = (database) => {
  const tables = psql(database, ['-c', `select schemaname || '.' || tablename from pg_tables where schemaname = 'public' or (schemaname = 'auth' and tablename in ('users', 'identities')) order by 1`]).trim().split('\n');
  return Object.fromEntries(tables.map((table) => [table, Number(psql(database, ['-c', `select count(*) from ${table}`]))]));
};

execFileSync(process.execPath, ['scripts/backup.mjs'], { cwd: root, stdio: 'inherit' });
const latest = readdirSync(new URL('backups/', root)).sort().at(-1);
const data = readFileSync(new URL(`backups/${latest}/data.sql`, root), 'utf8');

psql('postgres', ['-c', `drop database if exists ${scratch}`]);
psql('postgres', ['-c', `create database ${scratch}`]);
try {
  // Structure first (what the migrations and Supabase itself would create), then the backed-up rows.
  const structure = docker(['pg_dump', '-U', 'postgres', '-d', 'postgres', '--schema-only', '--no-owner', '--no-privileges', '-n', 'auth', '-n', 'public']);
  psql(scratch, [], `create schema if not exists extensions;\ncreate extension if not exists btree_gist;\ndrop schema public cascade;\n${structure.replace('CREATE SCHEMA public;', 'CREATE SCHEMA public;\nCREATE EXTENSION IF NOT EXISTS btree_gist WITH SCHEMA public;')}`);
  psql(scratch, ['--single-transaction'], `set session_replication_role = replica;\n${data}`);

  const [before, after] = [counts('postgres'), counts(scratch)];
  const differences = Object.keys(before).filter((table) => before[table] !== after[table]);
  if (differences.length > 0) throw new Error(`Restore mismatch: ${differences.map((t) => `${t} ${before[t]} -> ${after[t]}`).join(', ')}`);
  const rows = Object.values(before).reduce((sum, n) => sum + n, 0);
  console.log(`restore test passed: ${Object.keys(before).length} tables, ${rows} rows match`);
} finally {
  psql('postgres', ['-c', `drop database if exists ${scratch}`]);
}
