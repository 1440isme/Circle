import { test, expect } from '@playwright/test';
import { openChat, actors } from './workspace';

test('The sender sees the named reader and message actions after a second user opens chat', async ({ page, browser }) => {
  const other = await browser.newPage();
  try {
    await openChat(page, 'receipts');
    await openChat(other, 'receipts', 1);
    const text = 'Receipt ' + Date.now();
    const composer = page.locator('main textarea').last();
    await composer.fill(text);
    await composer.press('Enter');
    const received = other.getByText(text, { exact: true });
    await expect(received).toBeVisible();
    await received.hover();
    await expect(other.locator('button[title="Tùy chọn khác"]').last()).toBeVisible();
    await expect(page.locator('main [title="' + actors[1].name + '"]').last()).toBeVisible();
    const next = 'Follow-up ' + Date.now();
    await composer.fill(next);
    await composer.press('Enter');
    await expect(composer).toHaveValue('');
    await expect(other.getByText(next, { exact: true })).toBeVisible();
    await page.getByText(text, { exact: true }).click();
    await expect(page.getByText('Đã xem bởi ' + actors[1].name)).toBeVisible();
  } finally {
    await other.close();
  }
});
