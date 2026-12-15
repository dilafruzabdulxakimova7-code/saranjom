// Runs the API and the website on this computer, in one window.
//   npm run demo:start               build, then serve the finished site (lightest to leave running)
//   npm run demo:start -- --dev      development server that reloads on every change (uses more memory)
//   npm run demo:start -- --no-build reuse the last build (only if the ports are the same as then)
// Ctrl+C stops what this command started and nothing else. It never starts Docker and never stops
// another program: a busy port means the next free one is used.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { connect } from 'node:net';
import { freemem } from 'node:os';
import { fileURLToPath } from 'node:url';
import { localSettings, readWebEnv } from './context.mjs';
import { choosePort } from './ports.mjs';

const at = (relative) => fileURLToPath(new URL(`../../${relative}`, import.meta.url));
const dev = process.argv.includes('--dev');
const skipBuild = process.argv.includes('--no-build');

const fail = (message) => {
  console.error(message);
  process.exit(1);
};

const settings = localSettings();
const database = new URL(settings.databaseUrl);
const reachable = await new Promise((resolve) => {
  const socket = connect({ host: database.hostname.replace(/[[\]]/g, ''), port: Number(database.port || 5432) });
  const done = (result) => {
    socket.destroy();
    resolve(result);
  };
  socket.once('connect', () => done(true)).once('error', () => done(false)).setTimeout(2000, () => done(false));
});
if (!reachable) {
  fail(`Supabase is not running on this computer (nothing answers on port ${database.port}).\nOpen Docker Desktop yourself, then run: npm run db:start`);
}
const webEnv = readWebEnv();
if (webEnv === null) fail('apps/web/.env.local is missing. Run: npm run env:local');

const freeGb = freemem() / 1024 ** 3;
if (freeGb < 2) console.warn(`Only ${freeGb.toFixed(1)} GB of memory is free; building the site may be slow or be stopped by Windows.`);

const apiPort = await choosePort(4000);
const webPort = await choosePort(3000, [apiPort]);
const apiUrl = `http://localhost:${apiPort}`;
const webUrl = `http://localhost:${webPort}`;
if (apiPort !== 4000 || webPort !== 3000) console.log(`Port 4000 or 3000 is in use by something else; using ${apiPort} for the API and ${webPort} for the site.`);
// These win over the .env files, so the two programs find each other on the chosen ports.
const webVars = { ...process.env, NEXT_PUBLIC_API_URL: apiUrl };

const run = (command) => {
  const result = spawnSync(command, { cwd: at('.'), env: webVars, stdio: 'inherit', shell: true });
  if (result.status !== 0) fail(`"${command}" failed; see the messages above.`);
};
run('npm run build:shared');
run('npm run build -w @saranjom/api');
if (!dev && !(skipBuild && existsSync(at('apps/web/out/index.html')))) run('npm run build -w @saranjom/web');

const children = [];
let stopping = false;
function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const child of children) child.kill();
  process.exit(code);
}
process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));

function start(name, args, cwd, env) {
  const child = spawn(process.execPath, args, { cwd, env, stdio: 'inherit' });
  child.on('exit', (code) => {
    if (!stopping) console.error(`The ${name} stopped (code ${code}).`);
    stop(code ?? 1);
  });
  children.push(child);
}

start('API', ['--env-file-if-exists=.env', 'dist/main.js'], at('apps/api'), {
  ...process.env,
  PORT: String(apiPort),
  WEB_ORIGIN: `${webUrl},http://127.0.0.1:${webPort}`,
});
if (dev) {
  const next = createRequire(at('apps/web/package.json')).resolve('next/dist/bin/next');
  start('website', [next, 'dev', '-p', String(webPort)], at('apps/web'), webVars);
} else {
  start('website', [at('scripts/serve-static.mjs'), at('apps/web/out'), String(webPort)], at('.'), { ...process.env, API_ORIGIN: apiUrl });
}

const up = async (url) => {
  for (let attempt = 0; attempt < 240; attempt++) {
    if (await fetch(url).then((r) => r.ok, () => false)) return true;
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  return false;
};
const [apiUp, webUp] = await Promise.all([up(`${apiUrl}/health/ready`), up(`${webUrl}/uz/`)]);
if (!apiUp || !webUp) console.error(`Not answering yet: ${[!apiUp && 'API', !webUp && 'website'].filter(Boolean).join(' and ')}. See the messages above.`);
console.log(`
  Site:       ${webUrl}/uz/
  Sign in:    ${webUrl}/uz/login/
  API:        ${apiUrl}
  API health: ${apiUrl}/health/ready
  API docs:   ${apiUrl}/docs
  Test mail:  http://127.0.0.1:54324
  Database:   http://127.0.0.1:54323 (Supabase Studio)
${/^NEXT_PUBLIC_DEMO_LOGIN=true/m.test(webEnv) ? '' : '\n  No demo data yet: in another window run  npm run demo:seed  and start this again.\n'}
  Press Ctrl+C to stop the site and the API. Supabase keeps running until: npm run db:stop
`);
