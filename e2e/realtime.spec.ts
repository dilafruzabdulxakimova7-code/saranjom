import { createClient } from '@supabase/supabase-js';
import { createUser, db, expect, localSupabase, login, PASSWORD, test } from './helpers';

const notify = (userId: string) =>
  db.query(`insert into public.notifications (user_id, type, data) values ($1, 'booking_confirmed', '{"number": 1}')`, [userId]);

test('a new notification shows up without reloading or waiting for the next poll', async ({ page }) => {
  const customer = await createUser('customer', 'Jonli Mijoz');
  // The server says when it has started watching the table for this browser.
  const watching = new Promise<void>((resolve) =>
    page.on('websocket', (socket) =>
      socket.on('framereceived', ({ payload }) => {
        if (String(payload).includes('Subscribed to PostgreSQL')) resolve();
      }),
    ),
  );
  await login(page, customer.email);
  await expect(page.getByRole('link', { name: 'Bildirishnomalar: 0' }).first()).toBeVisible();
  await Promise.race([watching, page.waitForTimeout(10_000)]);

  await notify(customer.id);

  // The list is polled every 30 seconds, so only the live connection can be this quick.
  await expect(page.getByRole('link', { name: 'Bildirishnomalar: 1' }).first()).toBeVisible({ timeout: 8_000 });
});

test('the live feed carries only the signed-in person’s own rows', async () => {
  const mine = await createUser('customer', 'Jonli Birinchi');
  const other = await createUser('customer', 'Jonli Ikkinchi');
  const client = createClient(localSupabase.url, localSupabase.publishableKey, { auth: { persistSession: false } });
  await client.auth.signInWithPassword({ email: mine.email, password: PASSWORD });

  const heard: string[] = [];
  // Deliberately without a filter: the database itself has to hold the other person's row back.
  await new Promise<void>((resolve) => {
    client
      .channel('everything')
      .on('system', {}, (message: { status: string; extension: string }) => {
        if (message.status === 'ok' && message.extension === 'postgres_changes') resolve();
      })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications' }, (change) => heard.push(String(change.new.user_id)))
      .subscribe();
  });

  // Changes arrive in the order they were written, so once mine is here theirs would be too.
  await notify(other.id);
  await notify(mine.id);
  await expect.poll(() => heard, { timeout: 10_000 }).toEqual([mine.id]);
  await client.removeAllChannels();
});
