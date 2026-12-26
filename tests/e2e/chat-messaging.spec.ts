import { test, expect } from '@playwright/test';
import { openChat } from './workspace';

test('Sends a sequence of messages and keeps the newest message in view', async ({ page }) => {
  await openChat(page, 'chat');
  const composer = page.locator('main textarea').last();
  const list = page.locator('main .overflow-y-auto.pb-28');
  const prefix = 'Chat ' + Date.now() + ' #';
  for (let i = 1; i <= 12; i++) {
    const message = prefix + i + ' ' + 'kiểm tra cuộn tin nhắn '.repeat(8).trim();
    await composer.fill(message);
    await composer.press('Enter');
    await expect(composer).toHaveValue('');
    await expect(list.getByText(message, { exact: true })).toBeVisible();
  }
  await expect(list.getByText(new RegExp('^' + prefix))).toHaveCount(12);
  await expect.poll(() => list.evaluate(el => el.scrollHeight - el.clientHeight)).toBeGreaterThan(0);
  await expect.poll(() => list.evaluate(el => el.scrollHeight - el.scrollTop - el.clientHeight)).toBeLessThan(150);
});
