import { expect, test } from './helpers';

const ROUTES = ['', 'services/', 'services/details/?slug=standard', 'pricing/', 'how-it-works/', 'about/', 'faq/', 'contact/', 'privacy/', 'terms/', 'login/', 'register/', 'forgot-password/', 'book/'];

for (const locale of ['uz', 'ru']) {
  test(`every public page renders without errors or sideways scroll (${locale})`, async ({ page }) => {
    for (const route of ROUTES) {
      await page.goto(`/${locale}/${route}`);
      await expect(page.getByRole('heading', { level: 1 }), route).toBeVisible();
      await expect(page.locator('html')).toHaveAttribute('lang', locale);
      await page.waitForLoadState('networkidle');
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, `${locale}/${route} scrolls sideways`).toBeLessThanOrEqual(0);
    }
  });
}

test('every internal link on the public pages leads to a real page', async ({ page, request }) => {
  const links = new Set<string>();
  for (const route of ['', 'services/', 'how-it-works/', 'faq/', 'login/', 'register/', 'book/']) {
    await page.goto(`/uz/${route}`);
    await page.waitForLoadState('networkidle');
    for (const href of await page.locator('a[href^="/"]').evaluateAll((all) => all.map((a) => a.getAttribute('href')!))) links.add(href);
  }
  expect(links.size).toBeGreaterThan(10);
  for (const href of links) expect((await request.get(href)).status(), href).toBe(200);
});

test('a guest sees prices and can change the size without an account', async ({ page }) => {
  await page.goto('/uz/pricing/');
  const total = page.getByTestId('quote-total');
  const before = await total.innerText();
  await page.getByRole('button', { name: 'Ko‘paytirish: Xonalar' }).click();
  await expect(total).not.toHaveText(before);
});

test('the language switch keeps the page', async ({ page }) => {
  await page.goto('/uz/about/');
  const menu = page.getByRole('button', { name: 'Menyu' });
  if (await menu.isVisible()) await menu.click();
  await page.getByRole('button', { name: 'ru', exact: true }).filter({ visible: true }).click();
  await expect(page).toHaveURL(/\/ru\/about\/$/);
});

test('an unknown address shows the 404 page', async ({ page, allow }) => {
  allow.push(/404/);
  const response = await page.goto('/uz/nothing-here/');
  expect(response!.status()).toBe(404);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});

test('private areas send a guest to the login page', async ({ page }) => {
  await page.goto('/uz/admin/');
  await expect(page).toHaveURL(/\/uz\/login\/\?next=%2Fadmin/);
});
