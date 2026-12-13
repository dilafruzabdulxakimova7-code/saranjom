import { createUser, expect, login, test } from './helpers';

test('is installable and never keeps private data offline', async ({ page, context, request, allow }) => {
  allow.push(/ERR_INTERNET_DISCONNECTED|Failed to fetch|ERR_FAILED/); // going offline on purpose
  const manifest = await (await request.get('/manifest.webmanifest')).json();
  expect(manifest).toMatchObject({ start_url: '/uz/', display: 'standalone', theme_color: '#0b4f3c' });
  for (const icon of manifest.icons) expect((await request.get(icon.src)).status(), icon.src).toBe(200);

  const user = await createUser('customer', 'PWA Foydalanuvchi');
  await login(page, user.email);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await page.goto('/uz/account/profile/');
  await expect(page.getByRole('main').getByText(user.email)).toBeVisible();

  const cached = await page.evaluate(async () => {
    const urls: string[] = [];
    for (const name of await caches.keys()) for (const request of await (await caches.open(name)).keys()) urls.push(request.url);
    return urls;
  });
  expect(cached.length).toBeGreaterThan(0);
  // Only build files, icons and the offline page: no API, no Supabase, no rendered account pages.
  for (const url of cached) expect(new URL(url).origin + new URL(url).pathname).toMatch(/^http:\/\/localhost:3000\/(_next\/static\/|icons\/|offline\.html$)/);

  await context.setOffline(true);
  await page.goto('/uz/account/');
  await expect(page.getByRole('heading', { name: 'Internet aloqasi yo‘q' })).toBeVisible();
  await context.setOffline(false);
});
