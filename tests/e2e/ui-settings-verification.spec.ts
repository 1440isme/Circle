import { test, expect } from '@playwright/test';
import { openChat, settings } from './workspace';

test.describe('Appearance and settings', () => {
  test('Switches the current theme, persists it and opens the settings tabs', async ({ page }, testInfo) => {
    await openChat(page,'settings');
    const html = page.locator('html');
    await expect(html).toHaveAttribute('data-msg-theme', 'sage');
    await expect(html).toHaveAttribute('data-theme', 'light');
    await settings(page);
    await expect(page.locator('aside').getByText('Cài đặt chung')).toHaveCount(0);
    await page.getByTitle('Tối', { exact: true }).click();
    await expect(html).toHaveAttribute('data-theme', 'dark');
    await page.screenshot({path: testInfo.outputPath('dark.png')});
    await page.reload();
    await expect(html).toHaveAttribute('data-theme', 'dark');
    await settings(page);
    await page.getByTitle('Sáng', { exact: true }).click();
    await expect(html).toHaveAttribute('data-theme', 'light');
    for (const label of ['Phiên đăng nhập','Ngôn ngữ','Trợ giúp']) {
      await page.locator('aside button').filter({hasText:label}).click();
      await expect(page.locator('aside button').filter({hasText:label})).toHaveClass(/font-semibold/);
    }
    await page.screenshot({ path: testInfo.outputPath('settings.png') });
  });

  test('Selects ocean for the Circle and opens moments on the same device', async ({ page, isMobile }, info) => {
    await openChat(page, 'theme');
    const panel = page.locator('main [data-circle-theme]');
    const menu = page.getByRole('button', {name:/Mở danh sách nhóm/});
    if (isMobile) await menu.click();
    await page.getByRole('button', {name:'Cài đặt Vòng tròn',exact:true}).last().click();
    const ocean = page.getByTitle('Xanh Biển Pastel', {exact:true});
    await expect(ocean).toBeEnabled();
    await ocean.click();
    await expect(panel).toHaveAttribute('data-circle-theme', 'ocean');
    await page.reload();
    await expect(panel).toHaveAttribute('data-circle-theme', 'ocean');
    await page.screenshot({path:info.outputPath('ocean.png')});
    if (isMobile) await menu.click();
    await page.getByRole('button',{name:'Khoảnh khắc thường ngày',exact:true}).last().click();
    await expect(page).toHaveURL(/\/moments/, {timeout:25000});
    await expect(page.getByText('Chưa có khoảnh khắc thường ngày')).toBeVisible();
    await expect(page.locator('main')).toBeVisible();
    await page.screenshot({path:info.outputPath('moments.png')});
  });
});
