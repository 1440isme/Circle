import { test, expect, type Page } from '@playwright/test';
import { openChat, callButton } from './workspace';

const stage = (page: Page, label = 'Video Call') => page.getByRole('dialog', { name: label });
const miniWindow = (page: Page) => page.getByRole('region', { name: 'Video Call' });

async function joinCall(page: Page) {
  const ringing = page.getByTestId('accept-incoming-call-btn');
  const join = page.getByRole('button', { name: 'Tham gia cuộc gọi', exact: true });
  await expect(ringing.or(join).first()).toBeVisible({ timeout: 15000 });
  if (await ringing.isVisible()) await ringing.click();
  else await join.click();
}

async function leaveCall(pages: Page[], label = 'Video Call') {
  for (const client of pages) {
    await stage(client, label).getByRole('button', { name: 'Rời phòng' }).click();
    await expect(stage(client, label)).toBeHidden();
  }
}

test.describe.configure({ mode: 'serial' });

test('A minimized call keeps running while its member chats and changes page', async ({ page, browser, isMobile }) => {
  const guest = await browser.newPage();
  try {
    await Promise.all([openChat(page, 'mini'), openChat(guest, 'mini', 1)]);
    const summaries = guest.getByText('Cuộc gọi video kết thúc', { exact: true });
    const summaryCount = await summaries.count();
    await callButton(page, true).click();
    await joinCall(guest);
    await expect(stage(page).getByText('2 thành viên đang tham gia')).toBeVisible();
    await expect(stage(page).locator('video')).toHaveCount(2);

    await stage(page).getByRole('button', { name: 'Thu nhỏ' }).click();
    await expect(stage(page)).toBeHidden();
    const mini = miniWindow(page);
    await expect(mini).toBeVisible();
    const isPlaying = () => mini.locator('video').evaluate((video: HTMLVideoElement) => video.currentTime);
    const before = await isPlaying();
    await expect.poll(isPlaying).toBeGreaterThan(before);

    // The workspace behind the call is usable, and the message reaches the other member.
    const text = 'Minimized ' + Date.now();
    await page.getByRole('main').locator('textarea').last().fill(text);
    await page.keyboard.press('Enter');
    await stage(guest).getByRole('button', { name: 'Thu nhỏ' }).click();
    await expect(guest.getByRole('main').getByText(text, { exact: true })).toBeVisible();

    // Dragging moves the window without opening the call, and the window cannot leave the screen.
    const start = (await mini.boundingBox())!;
    await page.mouse.move(start.x + 60, start.y + 60);
    await page.mouse.down();
    await page.mouse.move(-400, 4000, { steps: 8 });
    await page.mouse.up();
    const end = (await mini.boundingBox())!;
    const viewport = page.viewportSize()!;
    expect(end.x).toBeGreaterThanOrEqual(0);
    expect(end.x).toBeLessThan(start.x);
    expect(end.y + end.height).toBeLessThanOrEqual(viewport.height);
    await expect(stage(page)).toBeHidden();

    if (isMobile) await page.getByRole('button', { name: /Mở danh sách nhóm/ }).click();
    await page.getByRole('button', { name: 'Lịch nhóm' }).first().click();
    await expect(page.getByRole('main').locator('textarea')).toHaveCount(0);
    await expect(mini).toBeVisible();
    await mini.getByRole('button', { name: 'Mở rộng cuộc gọi' }).last().click();
    await expect(stage(page).getByText('2 thành viên đang tham gia')).toBeVisible();

    await leaveCall([page]);
    await miniWindow(guest).getByRole('button', { name: 'Rời phòng' }).click();
    await expect(miniWindow(guest)).toBeHidden();
    await expect(summaries).toHaveCount(summaryCount + 1);
  } finally {
    await guest.close();
  }
});

test('The always-on-top window shows the call and returns it to the page', async ({ page }) => {
  await openChat(page, 'mini');
  const summaries = page.getByText('Cuộc gọi video kết thúc', { exact: true });
  const summaryCount = await summaries.count();
  const isSupported = await page.evaluate(() => 'documentPictureInPicture' in window);
  test.skip(!isSupported, 'Document Picture-in-Picture is unavailable in this browser');
  await callButton(page, true).click();
  await expect(stage(page).locator('video')).toBeVisible();
  const readWindow = () =>
    page.evaluate(() => {
      const { document: popup } = (window as any).documentPictureInPicture.window ?? {};
      if (!popup) return null;
      const videos = [...popup.querySelectorAll('video')] as HTMLVideoElement[];
      return {
        playing: videos.filter((video) => video.videoWidth > 0 && !video.paused).length,
        buttons: popup.querySelectorAll('button').length,
      };
    });

  await stage(page).getByRole('button', { name: 'Mở cửa sổ nổi' }).click();
  await expect.poll(readWindow).toEqual({ playing: 1, buttons: 4 });
  await expect(stage(page)).toBeHidden();

  await page.evaluate(() => (window as any).documentPictureInPicture.window.close());
  await expect(miniWindow(page)).toBeVisible();
  await miniWindow(page).getByRole('button', { name: 'Rời phòng' }).click();
  await expect(miniWindow(page)).toBeHidden();
  await expect(summaries).toHaveCount(summaryCount + 1);
});

test('Two members see each other full screen and larger calls fill the stage', async ({ page, browser }) => {
  const guests = [await browser.newPage(), await browser.newPage()];
  const { width, height } = page.viewportSize()!;
  const videoBoxes = () =>
    stage(page)
      .locator('video')
      .evaluateAll((videos) => videos.map((video) => video.parentElement!.getBoundingClientRect().toJSON() as DOMRect));
  try {
    await Promise.all([page, ...guests].map((client, index) => openChat(client, 'crowd', index)));
    const summaries = page.getByText('Cuộc gọi video kết thúc', { exact: true });
    const summaryCount = await summaries.count();
    await callButton(page, true).click();
    await joinCall(guests[0]);
    await expect(stage(page).locator('video')).toHaveCount(2);
    const [peer, self] = await videoBoxes();
    expect([peer.x, peer.y, peer.width, peer.height]).toEqual([0, 0, width, height]);
    expect(self.width * self.height).toBeLessThan((width * height) / 8);

    // Clicking the video hides the buttons, and clicking again brings them back.
    const controls = stage(page).getByRole('button', { name: 'Rời phòng' });
    const isShown = () => controls.evaluate((button) => getComputedStyle(button.closest('.transition-opacity')!).opacity);
    await page.mouse.click(width / 2, height / 2);
    await expect.poll(isShown).toBe('0');
    await page.mouse.click(width / 2, height / 2);
    await expect.poll(isShown).toBe('1');

    await joinCall(guests[1]);
    await expect(stage(page).locator('video')).toHaveCount(3);
    const boxes = await videoBoxes();
    const covered = boxes.reduce((sum, box) => sum + box.width * box.height, 0);
    expect(covered / (width * height)).toBeGreaterThan(0.6);
    for (const box of boxes) expect(box.x >= 0 && box.right <= width + 1 && box.bottom <= height).toBe(true);

    await leaveCall([...guests, page]);
    await expect(summaries).toHaveCount(summaryCount + 1);
  } finally {
    await Promise.all(guests.map((guest) => guest.close()));
  }
});

test('Eight members stay connected in one call', async ({ page, browser }) => {
  test.setTimeout(90_000);
  const guests = await Promise.all(Array.from({ length: 7 }, () => browser.newPage()));
  const pages = [page, ...guests];
  try {
    await Promise.all(pages.map((client, index) => openChat(client, 'crowd', index)));
    const summaries = page.getByText('Cuộc gọi thoại kết thúc', { exact: true });
    const summaryCount = await summaries.count();
    await callButton(page).click();
    await Promise.all(guests.map(joinCall));
    for (const client of pages) {
      const room = stage(client, 'Voice Room');
      await expect(room.getByText('8 thành viên đang tham gia')).toBeVisible({ timeout: 30_000 });
      await expect(room.getByText(/Đang kết nối|Mất kết nối/)).toHaveCount(0, { timeout: 30_000 });
      await expect(client.locator('audio')).toHaveCount(7);
    }

    await leaveCall(pages, 'Voice Room');
    await expect(summaries).toHaveCount(summaryCount + 1);
  } finally {
    await Promise.all(guests.map((guest) => guest.close()));
  }
});
