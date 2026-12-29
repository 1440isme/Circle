import { test, expect, type WebSocket } from '@playwright/test';
import { actors, login, openChat } from './workspace';

test('Signing out closes the realtime connection before the next account signs in', async ({ page }) => {
  let latest: WebSocket | undefined;
  page.on('websocket', (socket) => {
    if (socket.url().includes('/socket.io/')) latest = socket;
  });
  await openChat(page, 'logout');
  const first = latest!;
  expect(first.isClosed()).toBe(false);

  await page.locator('header').getByRole('button', { name: actors[0].name }).click();
  await page.getByRole('button', { name: 'Đăng xuất', exact: true }).click();
  await expect(page.locator('input[type=email]')).toBeVisible({ timeout: 15000 });
  await expect.poll(() => first.isClosed()).toBe(true);
  expect(latest).toBe(first);

  await login(page, 'logout', 1);
  await expect.poll(() => latest !== first && !latest!.isClosed()).toBe(true);
});
