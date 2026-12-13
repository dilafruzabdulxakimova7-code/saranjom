import { createUser, db, expect, login, test } from './helpers';

test('a customer applies, an admin approves and manages the platform', async ({ page, browser }) => {
  test.setTimeout(150_000);
  const applicant = await createUser('customer', 'Sardor Nomzod');
  const adminUser = await createUser('admin', 'E2E Admin');
  const main = page.getByRole('main');

  await test.step('customer edits the profile and applies', async () => {
    await login(page, applicant.email);
    await page.goto('/uz/account/profile/');
    await main.getByLabel('Telefon').fill('+998 90 111 22 33');
    await main.getByRole('button', { name: 'Saqlash' }).first().click();
    await expect(page.getByRole('status').filter({ hasText: 'Saqlandi' })).toBeVisible();

    await page.goto('/uz/account/become-cleaner/');
    await main.getByLabel('Tajriba (yil)').fill('2');
    await main.getByLabel('Tajribangiz haqida').fill('Ikki yil davomida uylarni tozalaganman.');
    await main.getByRole('checkbox').first().check();
    await main.getByRole('button', { name: 'Ariza yuborish' }).click();
    await expect(main.getByText('Arizangiz ko‘rib chiqilmoqda.')).toBeVisible();
  });

  await test.step('customer cannot open the admin panel', async () => {
    await page.goto('/uz/admin/');
    await expect(main.getByText('Bu amal uchun ruxsatingiz yo‘q.')).toBeVisible();
  });

  const context = await browser.newContext();
  const admin = await context.newPage();
  const panel = admin.getByRole('main');

  await test.step('admin approves the application', async () => {
    await login(admin, adminUser.email);
    await admin.goto('/uz/admin/applications/');
    const card = panel.getByRole('listitem').filter({ hasText: applicant.email });
    await card.getByRole('button', { name: 'Tasdiqlash' }).click();
    await admin.getByRole('dialog').getByRole('button', { name: 'Tasdiqlash' }).click();
    await expect(card).toHaveCount(0);
    await page.reload();
    await expect(page.getByRole('link', { name: 'Tozalovchi paneli' }).first()).toBeAttached();
  });

  await test.step('every admin page opens', async () => {
    for (const [route, heading] of [
      ['', /,\s*E2E/], ['bookings/', 'Buyurtmalar'], ['analytics/', 'Analitika'], ['customers/', 'Mijozlar'], ['cleaners/', 'Tozalovchilar'],
      ['users/', 'Foydalanuvchilar va rollar'], ['applications/', 'Arizalar'], ['catalog/', 'Xizmatlar'], ['pricing/', 'Narxlar'], ['areas/', 'Hududlar'],
      ['payments/', /To‘lov/], ['complaints/', 'Shikoyatlar'], ['reviews/', 'Sharhlar'], ['chats/', 'Chat nazorati'], ['messages/', 'Murojaatlar'],
      ['announcements/', /E’lon/], ['notifications/', /Bildirishnoma/], ['audit/', 'Audit jurnali'], ['settings/', 'Sozlamalar'], ['profile/', /Profil/], ['security/', /Xavfsizlik/],
    ] as const) {
      await admin.goto(`/uz/admin/${route}`);
      await expect(panel.getByRole('heading', { level: 1, name: heading })).toBeVisible();
      await admin.waitForLoadState('networkidle');
      await expect(panel.getByRole('alert'), `${route} shows an error`).toHaveCount(0);
      const overflow = await admin.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, `admin/${route} scrolls sideways`).toBeLessThanOrEqual(0);
    }
  });

  await test.step('admin adds an extra service and saves settings', async () => {
    const slug = `e2e-${Date.now()}`;
    await admin.goto('/uz/admin/catalog/');
    await panel.getByRole('button', { name: 'Qo‘shimchalar' }).click();
    await panel.getByRole('button', { name: 'Qo‘shimcha qo‘shish' }).click();
    const dialog = admin.getByRole('dialog');
    await dialog.getByLabel('Kod nomi (lotin)').fill(slug);
    await dialog.getByLabel('Nomi (o‘zbekcha)').fill('Sinov qo‘shimchasi');
    await dialog.getByLabel('Nomi (ruscha)').fill('Тестовая услуга');
    await dialog.getByLabel('Narx', { exact: true }).fill('1000');
    await dialog.getByLabel('Daqiqa').fill('15');
    await dialog.getByLabel('Faol').uncheck(); // keep the public catalog clean
    await dialog.getByRole('button', { name: 'Saqlash' }).click();
    await expect(panel.getByText(slug)).toBeVisible();
    await db.query('delete from public.service_extras where slug = $1', [slug]);

    await admin.goto('/uz/admin/settings/');
    await panel.getByRole('button', { name: 'Saqlash' }).click();
    await expect(panel.getByText('Saqlandi')).toBeVisible();
  });

  await test.step('admin blocks the user, who loses access at once', async () => {
    await admin.goto('/uz/admin/users/');
    await panel.getByLabel('Ism, email yoki telefon').fill(applicant.email);
    const row = panel.getByRole('row').filter({ hasText: applicant.email });
    await row.getByRole('button', { name: 'Bloklash' }).click();
    await admin.getByRole('dialog').getByRole('button', { name: 'Bloklash' }).click();
    await expect(row.getByRole('button', { name: 'Blokdan chiqarish' })).toBeVisible();
    await page.goto('/uz/account/');
    await expect(main.getByText('Hisobingiz bloklangan.', { exact: false })).toBeVisible();
  });
  await context.close();
});
