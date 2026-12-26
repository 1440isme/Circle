import { test, expect } from '@playwright/test';
import { openChat, settings, callButton } from './workspace';

test('Checks call controls, password guidance, field validation and sessions', async ({ page }, testInfo) => {
  await openChat(page, 'security');
  await expect(callButton(page)).toBeVisible();
  await expect(callButton(page,true)).toBeVisible();
  await settings(page);
  await page.locator('aside button').filter({hasText:'Mật khẩu & Bảo mật'}).click();
  await expect(page.getByText(/Để bảo vệ tài khoản, hãy sử dụng mật khẩu mạnh/)).toBeVisible();
  await expect(page.getByText(/Nhập mã 6 số được gửi tới email/)).toBeVisible();
  const fields = page.getByPlaceholder('••••••••', {exact:true});
  await fields.nth(0).fill('ExampleCurrent1!');
  await fields.nth(1).fill('weak');
  await expect(page.getByText('Tối thiểu 8 ký tự', {exact:true})).toBeVisible();
  await fields.nth(1).fill('ExampleNew1!');
  await fields.nth(2).fill('ExampleNew1!');
  await expect(page.getByText('Mật khẩu trùng khớp', {exact:true})).toBeVisible();
  await page.locator('aside button').filter({hasText:'Phiên đăng nhập'}).click();
  await expect(page.getByText('Thiết bị này', {exact:true}).first()).toBeVisible();
  await page.screenshot({path:testInfo.outputPath('sessions.png')});
});
