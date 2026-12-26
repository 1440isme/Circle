import { test, expect } from '@playwright/test';
import { openChat, login, actors } from './workspace';

test('Logs in, selects the fixture Circle and posts a message to its channel', async ({ page }) => {
  await openChat(page, 'core');
  const composer = page.locator('main textarea').last();
  const message = 'Kiểm thử luồng chính ' + Date.now();
  await composer.fill(message);
  const sent = page.waitForResponse(r => r.request().method() === 'POST' && r.url().endsWith('/messages'));
  await composer.press('Enter');
  expect((await sent).ok()).toBeTruthy();
  await expect(composer).toHaveValue('');
  await expect(page.locator('main .overflow-y-auto.pb-28').getByText(message, {exact:true})).toBeVisible();
  await page.reload();
  await expect(page.locator('main .overflow-y-auto.pb-28').getByText(message, {exact:true})).toBeVisible();
});

test('Opens the profile, checks avatar controls and enters edit mode', async ({ page }) => {
  await login(page, 'profile');
  await page.locator('header').getByRole('button', {name:actors[0].name}).click();
  await page.getByRole('button', {name:'Hồ sơ cá nhân'}).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByTitle('Đổi ảnh đại diện').first()).toBeVisible();
  await dialog.getByRole('button',{name:'Chỉnh sửa hồ sơ'}).click();
  await expect(dialog.getByText('Lưu thay đổi')).toBeVisible();
});
