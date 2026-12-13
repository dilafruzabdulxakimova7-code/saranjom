import type { Page } from '@playwright/test';
import { createUser, db, expect, login, mailedCode, newEmail, PASSWORD, test } from './helpers';

const tashkentDay = (days: number) => new Date(Date.now() + 5 * 3_600_000 + days * 86_400_000).toISOString().slice(0, 10);

test('a guest books, a cleaner does the job and the customer rates it', async ({ page, browser, allow }) => {
  test.setTimeout(180_000);
  allow.push(/auth\/v1\/verify/); // the deliberate wrong code below
  const main = page.getByRole('main');
  const area = (await db.query(`select id from public.areas where slug = 'yunusobod'`)).rows[0].id as string;
  const street = `E2E ko‘chasi ${Date.now() % 100000}`;

  const next = () => main.getByRole('button', { name: 'Davom etish' }).click();
  await test.step('guest goes through the eight steps without an account', async () => {
    await page.goto('/uz/book/');
    await next();
    await expect(main.getByRole('alert')).toContainText('xizmat turini tanlang');
    await main.getByRole('radio', { name: /Kundalik tozalash/ }).check({ force: true });
    await next();
    await main.getByRole('button', { name: 'Ko‘paytirish: Xonalar' }).click();
    await next();
    await main.getByRole('checkbox').first().check({ force: true });
    await next();
    await main.getByLabel('Hudud').selectOption(area);
    await main.getByLabel('Ko‘cha va uy').fill(street);
    await next();
    await main.getByLabel('Boshqa sana').fill(tashkentDay(3));
    await main.getByRole('radio', { name: '10:00' }).check({ force: true });
    await next();
    await expect(main.getByTestId('quote-total').first()).toBeVisible();
    await next();
    await main.getByLabel('Izoh').fill('Domofon kodi 12');
    // Going back keeps the answers.
    await main.getByRole('button', { name: 'Orqaga' }).click();
    await next();
    await expect(main.getByLabel('Izoh')).toHaveValue('Domofon kodi 12');
    await next();
    await expect(main.getByText(street)).toBeVisible();
  });

  const email = newEmail();
  await test.step('registers with the emailed code and keeps the draft', async () => {
    await main.getByRole('link', { name: 'Ro‘yxatdan o‘tish' }).click();
    await main.getByLabel('Ism va familiya').fill('Aziza Karimova');
    await main.getByLabel('Email').fill(email);
    await main.getByLabel('Parol').fill(PASSWORD);
    await main.getByRole('button', { name: 'Ro‘yxatdan o‘tish' }).click();

    const code = await mailedCode(email);
    await main.getByLabel('Tasdiqlash kodi').fill(code === '000000' ? '111111' : '000000');
    await main.getByRole('button', { name: 'Tasdiqlash', exact: true }).click();
    await expect(main.getByRole('alert')).toContainText('Kod noto‘g‘ri');
    await main.getByLabel('Tasdiqlash kodi').fill(code);
    await main.getByRole('button', { name: 'Tasdiqlash', exact: true }).click();

    await expect(page).toHaveURL(/\/uz\/book\/$/);
    await expect(main.getByText(street)).toBeVisible();
  });

  let bookingId = '';
  let number = '';
  await test.step('places the order', async () => {
    await main.getByRole('button', { name: 'Buyurtmani tasdiqlash' }).click();
    await expect(page).toHaveURL(/\/uz\/account\/booking\/\?id=/);
    await expect(main.getByText('Tozalovchi kutilmoqda')).toBeVisible();
    bookingId = new URL(page.url()).searchParams.get('id')!;
    number = /№(\d+)/.exec(await main.innerText())![1]!;
  });

  const cleanerUser = await createUser('cleaner', 'Dilnoza Tozalovchi', 'yunusobod');
  const cleanerContext = await browser.newContext();
  const cleaner: Page = await cleanerContext.newPage();
  const job = cleaner.getByRole('main');
  const jpeg = async () => ({ name: 'photo.jpg', mimeType: 'image/jpeg', buffer: await cleaner.screenshot({ type: 'jpeg' }) });

  await test.step('cleaner accepts the job without seeing the street first', async () => {
    await login(cleaner, cleanerUser.email);
    await cleaner.goto('/uz/cleaner/offers/');
    const card = job.getByRole('listitem').filter({ hasText: `№${number} ` });
    await expect(card).toBeVisible();
    await expect(job.getByText(street)).toHaveCount(0);
    await card.getByRole('button', { name: 'Qabul qilish' }).click();
    await expect(cleaner.getByRole('status').filter({ hasText: 'Ish qabul qilindi' })).toBeVisible();
    await cleaner.goto('/uz/cleaner/jobs/');
    await job.getByRole('link').filter({ hasText: `№${number} ` }).click();
    await expect(job.getByText(street)).toBeVisible();
    await expect(job.getByText('Aziza Karimova')).toBeVisible();
  });

  await test.step('cleaner uploads photos and runs the job', async () => {
    await expect(job.getByRole('button', { name: 'Ishni boshlash' })).toBeDisabled();
    await job.getByLabel('Rasm yuklash: Oldingi rasmlar').setInputFiles(await jpeg());
    await expect(job.getByAltText('Oldingi rasmlar — 1-rasm')).toBeVisible();
    // The appointment is three days away: move it to now instead of waiting.
    await db.query(`update public.bookings set scheduled_at = now(), ends_at = now() + interval '3 hours' where id = $1`, [bookingId]);
    await job.getByRole('button', { name: 'Ishni boshlash' }).click();
    await expect(job.getByRole('button', { name: 'Ishni tugatish' })).toBeVisible();

    await job.getByPlaceholder('Xabar yozing…').fill('Salom, ishni boshladim');
    await job.getByRole('button', { name: 'Yuborish', exact: true }).click();
    await page.reload();
    await expect(main.getByText('Salom, ishni boshladim')).toBeVisible();
    await main.getByPlaceholder('Xabar yozing…').fill('Rahmat!');
    await main.getByRole('button', { name: 'Yuborish', exact: true }).click();
    await expect(job.getByText('Rahmat!')).toBeVisible({ timeout: 15_000 });

    await job.getByLabel('Rasm yuklash: Keyingi rasmlar').setInputFiles(await jpeg());
    await expect(job.getByAltText('Keyingi rasmlar — 1-rasm')).toBeVisible();
    await job.getByRole('button', { name: 'Ishni tugatish' }).click();
    const sure = cleaner.getByRole('dialog');
    await sure.getByLabel('Mijozga hisobot').fill('Hammasi bajarildi');
    await sure.getByRole('button', { name: 'Ishni tugatish' }).click();
    await expect(job.getByText('Yakunlangan', { exact: true }).first()).toBeVisible();
  });

  await test.step('customer sees the result and rates it', async () => {
    await page.reload();
    await expect(main.getByText('Yakunlangan', { exact: true })).toBeVisible();
    await expect(main.getByAltText('Keyingi rasmlar — 1-rasm')).toBeVisible();
    await main.getByRole('radio', { name: '5 yulduz' }).check({ force: true });
    await main.getByRole('button', { name: 'Baholash' }).click();
    await expect(main.getByText('Sizning bahoyingiz')).toBeVisible();
    await page.goto('/uz/account/notifications/');
    await expect(main.getByText(`№${number}: tozalash yakunlandi`)).toBeVisible();
  });

  await test.step('cleaner sees the earnings', async () => {
    await cleaner.goto('/uz/cleaner/earnings/');
    await expect(job.getByText('Bajarilgan ishlar').first()).toBeVisible();
    await cleaner.goto('/uz/cleaner/profile/');
    await job.getByRole('button', { name: 'Saqlash' }).first().click();
    await expect(cleaner.getByRole('status').filter({ hasText: /saqlandi/i })).toBeVisible();
  });
  await cleanerContext.close();
});
