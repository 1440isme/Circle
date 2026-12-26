import { expect, test, type Page } from '@playwright/test';

export const actors = [{ name: 'QA 0' }, { name: 'QA 1' }];

export async function login(page: Page, scenario: string, index = 0) {
  const password = process.env.CIRCLE_E2E_PASSWORD;
  if (!password) throw new Error('Set CIRCLE_E2E_PASSWORD and run seed-local.cjs first');
  await page.goto('/login');
  const email = scenario + '-' + test.info().project.name + '-' + index + '@circle.local';
  await page.locator('input[type=email]').fill(email);
  await page.locator('input[type=password]').fill(password);
  const result = page.waitForResponse(r => r.url().endsWith('/api/auth/login') && r.request().method() === 'POST');
  await page.locator('button[type=submit]').click();
  expect((await result).status()).toBe(200);
  await expect(page.locator('header').getByRole('button', { name: actors[index].name })).toBeVisible({ timeout: 20000 });
}

export async function openChat(page: Page, scenario: string, index = 0) {
  await login(page, scenario, index);
  const history = page.waitForResponse(r => r.request().method() === 'GET' && /\/channels\/[^/]+\/messages\?/.test(r.url()));
  let joined = false;
  page.on('websocket', socket => {
    const joins = new Set<string>();
    socket.on('framesent', frame => {
      const match = /^42(\d+)\["chat:join-channel"/.exec(String(frame.payload));
      if (match) joins.add(match[1]);
    });
    socket.on('framereceived', frame => {
      const reply = /^43(\d+)\[(\{.*\})\]$/.exec(String(frame.payload));
      if (reply && joins.has(reply[1]) && JSON.parse(reply[2]).success) joined = true;
    });
  });
  await page.goto('/chat');
  expect((await history).ok()).toBeTruthy();
  await expect.poll(() => joined, {message:'Join the realtime channel before sending'}).toBe(true);
  const main = page.getByRole('main');
  await expect(main.getByRole('heading', { name: 'QA Circle', exact: true })).toBeVisible();
  await expect(main.locator('textarea').last()).toBeVisible();
}

export const callButton = (page: Page, video = false) =>
  page.getByRole('button', { name: video ? /^(Bắt đầu cuộc gọi video|Gọi video)$/ : /^(Bắt đầu phòng gọi thoại|Gọi thoại)$/ });

export async function settings(page: Page) {
  await page.locator('header').getByRole('button', { name: actors[0].name }).click();
  await page.getByRole('button', { name: 'Cài đặt hệ thống' }).click();
  await expect(page.locator('aside').getByText('Giao diện', { exact: true })).toBeVisible();
}
