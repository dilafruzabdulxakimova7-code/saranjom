// Settings every demo command needs, checked before anything is opened.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { root, setting } from '../lib/env.mjs';
import { assertDemoTarget } from './guard.mjs';
import { HOSTED } from './mode.mjs';

export const webEnvFile = new URL('frontend/.env.local', root);

const optional = (name) => {
  try {
    return setting(name);
  } catch {
    return undefined;
  }
};

export function localSettings() {
  const target = { supabaseUrl: setting('SUPABASE_URL'), databaseUrl: setting('DATABASE_URL'), nodeEnv: optional('NODE_ENV'), hosted: HOSTED };
  assertDemoTarget(target); // before the secret key is even read
  return { ...target, secretKey: setting('SUPABASE_SECRET_KEY'), hosted: HOSTED };
}

export const readWebEnv = () => (!HOSTED && existsSync(webEnvFile) ? readFileSync(webEnvFile, 'utf8') : null);
export const writeWebEnv = (text) => {
  if (!HOSTED) writeFileSync(webEnvFile, text); // the hosted demo never touches the local website settings
};
