import { test, expect } from '@playwright/test';
import { openChat, settings } from './workspace';

test('Checks workspace themes and Circle management tabs', async ({page,isMobile},info) => {
  await openChat(page,'workspace');
  await page.screenshot({path:info.outputPath('workspace-light.png')});
  await settings(page);
  await page.getByTitle('Tối',{exact:true}).click();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
  if (isMobile) await page.getByRole('button',{name:/Mở danh sách nhóm/}).click();
  await page.getByRole('button',{name:'Cài đặt Vòng tròn',exact:true}).last().click();
  const tabs = ['Thông tin chung','Thành viên','Thông báo & Quyền riêng tư','Thiết lập Vòng tròn','Trợ giúp & Báo cáo'];
  for (const [i,name] of tabs.entries()) {
    await page.locator('aside button').filter({hasText:name}).last().click({timeout:6000});
    await expect(page.locator('aside button').filter({hasText:name}).last()).toHaveClass(/font-semibold/);
    await page.screenshot({path:info.outputPath('tab-'+i+'.png')});
  }
});
