// Serves the exported website on this machine with the security headers from render.yaml.
// Usage: node scripts/serve-static.mjs [folder] [port]
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, resolve, sep } from 'node:path';

const [folder = 'apps/web/out', port = '3000'] = process.argv.slice(2);
const root = resolve(folder);

const blueprint = readFileSync(new URL('../render.yaml', import.meta.url), 'utf8');
const headers = Object.fromEntries(
  [...blueprint.matchAll(/- path: \/\*\r?\n\s+name: (\S+)\r?\n\s+value: (.+)/g)].map(([, name, value]) => [name, value.trim().replace(/^"(.*)"$/, '$1')]),
);
if (!headers['Content-Security-Policy']) throw new Error('No Content-Security-Policy found in render.yaml');
// On a developer machine the API and Supabase are on localhost, and there is no HTTPS.
const api = process.env.API_ORIGIN ?? 'http://localhost:4000';
const local = `http://127.0.0.1:54321 ws://127.0.0.1:54321 ${api}`;
headers['Content-Security-Policy'] = headers['Content-Security-Policy'].replace(/(connect-src|img-src)([^;]*)/g, `$1$2 ${local}`);
delete headers['Strict-Transport-Security'];

const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8',
};

createServer((request, response) => {
  let url;
  let path;
  try {
    url = new URL(request.url, 'http://localhost');
    path = decodeURIComponent(url.pathname);
  } catch {
    response.writeHead(400).end();
    return;
  }
  let file = resolve(join(root, path));
  if (file !== root && !file.startsWith(root + sep)) {
    response.writeHead(403).end();
    return;
  }
  if (existsSync(file) && statSync(file).isDirectory()) {
    if (!url.pathname.endsWith('/')) {
      response.writeHead(301, { location: `${url.pathname}/${url.search}` }).end();
      return;
    }
    file = join(file, 'index.html');
  }
  let status = 200;
  if (!existsSync(file)) {
    file = join(root, '404.html');
    status = 404;
  }
  response.writeHead(status, { ...headers, 'content-type': types[extname(file)] ?? 'application/octet-stream' });
  createReadStream(file).pipe(response);
}).listen(Number(port), () => console.log(`Serving ${folder} on http://localhost:${port}`));
