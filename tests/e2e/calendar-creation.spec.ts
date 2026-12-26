import { test, expect } from '@playwright/test';
import { openChat } from './workspace';

test('Open the calendar, choose a date and time and create an event', async ({ page, isMobile }) => {
  await openChat(page, 'calendar');
  if (isMobile) await page.getByRole('button', { name: /Mở danh sách nhóm/ }).click();
  await page.getByRole('button', { name: 'Lịch nhóm', exact: true }).last().click();
  await page.getByRole('button', { name: /Tạo sự kiện|Lên lịch hẹn mới/ }).first().click({timeout:10000});
  const title = 'Họp kiểm thử ' + Date.now();
  await page.getByPlaceholder(/Thêm tiêu đề sự kiện/).fill(title);
  await page.getByPlaceholder(/Thêm địa điểm/).fill('Phòng họp 1');
  await page.getByPlaceholder(/Thêm ghi chú/).fill('Xác nhận lịch họp nhóm');
  const [start, end] = await page.evaluate(() => [24,25].map(hours => {
    const date = new Date(Date.now() + hours * 3600000);
    return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  }));
  const dates = page.locator('input[type=datetime-local]');
  await dates.first().fill(start);
  await dates.last().fill(end);
  await expect(dates.first()).toHaveValue(start);
  await expect(dates.last()).toHaveValue(end);
  const saved = page.waitForResponse(r => r.request().method() === 'POST' && r.url().includes('calendar-events'));
  await page.getByRole('button', { name: 'Lưu', exact: true }).click();
  expect((await saved).ok()).toBeTruthy();
  const day = page.getByRole('button', { name: new RegExp(title) }).first();
  if (isMobile) await day.click({timeout:8000});
  await expect(page.getByText(title, {exact:true}).first()).toBeVisible();
});
