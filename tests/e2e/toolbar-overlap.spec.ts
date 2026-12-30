import { expect, test, type Locator } from '@playwright/test';
import { login } from './workspace';

async function expectBelow(content: Locator, controls: Locator[]) {
  await expect(content).toBeVisible();
  for (const control of controls) await expect(control).toBeVisible();
  await expect.poll(async () => {
    const top = (await content.boundingBox())!.y;
    const boxes = await Promise.all(controls.map(control => control.boundingBox()));
    return top - Math.max(...boxes.map(box => box!.y + box!.height));
  }, { message: 'Content must start below the floating toolbar' }).toBeGreaterThanOrEqual(0);
}

test('Keeps planning and album titles clear of the floating toolbar', async ({ page, isMobile }, info) => {
  const sizes = isMobile
    ? [page.viewportSize()!]
    : [1024, 1280, 1366, 1440, 1640].map(width => ({ width, height: 768 }));
  await login(page, 'toolbar');

  await page.goto('/planning');
  await page.getByRole('heading', { name: 'QA Toolbar Planning Sheet' }).click();
  for (const size of sizes) {
    await page.setViewportSize(size);
    await expectBelow(page.locator('table thead'), [
      page.getByRole('button', { name: 'Thêm dòng' }).first(),
      page.getByTitle('Xóa bảng kế hoạch').first(),
    ]);
    await page.screenshot({ path: info.outputPath(`planning-${size.width}.png`) });
  }

  await page.goto('/albums');
  await page.getByText('QA Toolbar Album').first().click();
  for (const size of sizes) {
    await page.setViewportSize(size);
    await expectBelow(page.getByRole('heading', { name: 'QA Toolbar Album' }), [
      page.getByRole('button', { name: 'Chọn', exact: true }).first(),
      page.getByTitle('Xóa album này').first(),
    ]);
    await page.screenshot({ path: info.outputPath(`album-${size.width}.png`) });
  }
});
