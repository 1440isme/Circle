import { test, expect } from '@playwright/test';
import { openChat, callButton } from './workspace';

for (const video of [false, true]) {
  const label = video ? 'Video Call' : 'Voice Room';
  test(label + ' connects two members and creates one summary after both leave', async ({ page, browser }) => {
    const guest = await browser.newPage();
    try {
      const scenario = video ? 'video' : 'voice';
      await Promise.all([openChat(page, scenario), openChat(guest, scenario, 1)]);
      const pages = [page, guest];
      const rooms = pages.map(p => p.getByRole('dialog', { name: label }));
      const summaries = pages.map(p => p.getByText(video ? 'Cuộc gọi video kết thúc' : 'Cuộc gọi thoại kết thúc', { exact: true }));
      const counts = await Promise.all(summaries.map(s => s.count()));
      await callButton(page, video).click();
      await expect(rooms[0]).toBeVisible();
      const incoming = guest.getByTestId('accept-incoming-call-btn');
      const join = guest.getByRole('button', {name:'Tham gia cuộc gọi',exact:true});
      await expect(incoming.or(join).first()).toBeVisible({ timeout: 15000 });
      if (await incoming.isVisible()) await incoming.click();
      else await join.click();
      for (const room of rooms) {
        await expect(room.getByText('2 thành viên đang tham gia')).toBeVisible();
        if (video) await expect(room.locator('video').first()).toBeVisible();
      }
      await rooms[1].getByRole('button', { name: 'Rời phòng' }).click();
      await expect(rooms[1]).toBeHidden();
      await expect(rooms[0].getByText('1 thành viên đang tham gia')).toBeVisible();
      await rooms[0].getByRole('button', { name: 'Rời phòng' }).click();
      await expect(rooms[0]).toBeHidden();
      for (const [i, p] of pages.entries()) {
        await expect(summaries[i]).toHaveCount(counts[i] + 1);
        await expect(callButton(p, video)).toBeEnabled();
      }
    } finally {
      await guest.close();
    }
  });
}
