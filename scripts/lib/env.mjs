// Reads a setting from the environment, falling back to the local apps/api/.env file.
import { existsSync, readFileSync } from 'node:fs';

export const root = new URL('../../', import.meta.url);

export function setting(name) {
  if (process.env[name]) return process.env[name];
  const file = new URL('apps/api/.env', root);
  const value = existsSync(file) ? new RegExp(`^${name}=(.+)$`, 'm').exec(readFileSync(file, 'utf8'))?.[1].trim() : undefined;
  if (!value) throw new Error(`Set ${name} (environment variable or apps/api/.env)`);
  return value;
}

export const isLocal = (url) => /@(127\.0\.0\.1|localhost)[:/]|^https?:\/\/(127\.0\.0\.1|localhost)[:/]/.test(url);
