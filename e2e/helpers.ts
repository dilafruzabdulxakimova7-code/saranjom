import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createClient } from '@supabase/supabase-js';
import { expect, type Page, test as base } from '@playwright/test';
import pg from 'pg';

const value = (file: string, name: string) => new RegExp(`^${name}=(.+)$`, 'm').exec(readFileSync(file, 'utf8'))![1]!.trim();
const supabaseUrl = value('apps/api/.env', 'SUPABASE_URL');
const databaseUrl = value('apps/api/.env', 'DATABASE_URL');
if (!/127\.0\.0\.1|localhost/.test(supabaseUrl) || !/127\.0\.0\.1|localhost/.test(databaseUrl)) {
  throw new Error('End-to-end tests run only against a local Supabase');
}

const admin = createClient(supabaseUrl, value('apps/api/.env', 'SUPABASE_SECRET_KEY'), { auth: { persistSession: false } });
export const db = new pg.Pool({ connectionString: databaseUrl, max: 2 });
/** What a browser is given: for tests that talk to Supabase the way the website does. */
export const localSupabase = { url: supabaseUrl, publishableKey: value('apps/web/.env.local', 'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY') };

export const PASSWORD = 'Test-pass-123';
export const newEmail = () => `e2e-${randomUUID().slice(0, 12)}@example.test`;

export async function createUser(role: 'customer' | 'cleaner' | 'admin', fullName: string, areaSlug?: string) {
  const email = newEmail();
  const { data, error } = await admin.auth.admin.createUser({ email, password: PASSWORD, email_confirm: true, user_metadata: { full_name: fullName } });
  if (error) throw error;
  const id = data.user.id;
  await db.query('update public.profiles set role = $2 where id = $1', [id, role]);
  if (role === 'cleaner') {
    await db.query('insert into public.cleaner_profiles (user_id) values ($1)', [id]);
    await db.query('insert into public.cleaner_areas (cleaner_id, area_id) select $1, id from public.areas where slug = $2', [id, areaSlug]);
  }
  return { id, email };
}

/** The code from the local mail catcher, as a person would read it from their inbox. */
export async function mailedCode(email: string): Promise<string> {
  let code = '';
  await expect
    .poll(async () => {
      const found = await (await fetch(`http://127.0.0.1:54324/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`)).json();
      if (!found.messages.length) return '';
      const message = await (await fetch(`http://127.0.0.1:54324/api/v1/message/${found.messages[0].ID}`)).json();
      code = />\s*(\d{6})\s*</.exec(message.HTML)?.[1] ?? '';
      return code;
    }, { timeout: 20_000, message: 'the email with the code did not arrive' })
    .not.toBe('');
  return code;
}

export async function login(page: Page, email: string) {
  await page.goto('/uz/login/');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Parol').fill(PASSWORD);
  // Exact: in a demo build the page also has "… sifatida kirish" buttons.
  await page.getByRole('main').getByRole('button', { name: 'Kirish', exact: true }).click();
  await expect(page).toHaveURL(/\/uz\/account\/$/);
}

/**
 * Fails a test on any browser error: an exception, a console error or a content security violation.
 * `allow` lists errors a test causes on purpose.
 */
export const test = base.extend<{ problems: string[]; allow: RegExp[] }>({
  allow: [async ({}, use) => use([]), { scope: 'test' }],
  problems: [
    async ({ context, allow }, use) => {
      const problems: string[] = [];
      context.on('page', (page) => watch(page));
      const watch = (page: Page) => {
        page.on('pageerror', (error) => problems.push(`exception: ${error.message}`));
        page.on('console', (message) => {
          if (message.type() === 'error') problems.push(`console: ${message.text()} (${message.location().url})`);
        });
      };
      context.pages().forEach(watch);
      await use(problems);
      expect(problems.filter((p) => !allow.some((pattern) => pattern.test(p)))).toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };
