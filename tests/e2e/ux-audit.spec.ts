import { test, expect } from '@playwright/test';
import { openChat, settings } from './workspace';

test('Checks chat search, dark and light modes and narrow layout', async ({page},info) => {
  await openChat(page,'audit');
  await page.screenshot({path:info.outputPath('chat.png')});
  await page.getByRole('button',{name:/Tìm kiếm trong cuộc trò chuyện/}).first().click();
  await expect(page.locator('input[placeholder*="Tìm kiếm"]').last()).toBeVisible();
  await page.screenshot({path:info.outputPath('search.png')});
  await page.reload();
  await settings(page);
  for (const [name,mode] of [['Tối','dark'],['Sáng','light']]) {
    await page.getByTitle(name,{exact:true}).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme',mode);
    await page.screenshot({path:info.outputPath(mode+'.png')});
  }
  await page.reload();
  await page.setViewportSize({width:390,height:844});
  await expect(page.locator('main textarea').last()).toBeInViewport();
  await page.screenshot({path:info.outputPath('mobile.png')});
});
