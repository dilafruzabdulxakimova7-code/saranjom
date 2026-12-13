// Next.js 16 static export built on Windows writes navigation payloads into nested folders
// (__next.$d$locale/x/__PAGE__.txt) while the browser asks for dot-joined names
// (__next.$d$locale.x.__PAGE__.txt). This flattens them. On Linux builds there is nothing to do.
import { readdirSync, renameSync, rmSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const out = fileURLToPath(new URL('../apps/web/out/', import.meta.url));

function filesUnder(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? filesUnder(path) : [path];
  });
}

let moved = 0;
function walk(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (!statSync(path).isDirectory() || name === '_next') continue;
    if (!name.startsWith('__next.')) {
      walk(path);
      continue;
    }
    for (const file of filesUnder(path)) {
      renameSync(file, join(dir, relative(dir, file).split(sep).join('.')));
      moved++;
    }
    rmSync(path, { recursive: true });
  }
}
walk(out);
console.log(`export paths: ${moved} files flattened`);
