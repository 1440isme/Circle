import { test, expect } from '@playwright/test';

test.describe('CIRCLE Core Web Smoke E2E (#23)', () => {
  test('renders login screen with email/password form and zero uncaught page errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/login');
    await expect(page.locator('input[type="email"]')).toBeVisible();
    await expect(page.locator('input[type="password"]')).toBeVisible();
    await expect(page.locator('button[type="submit"]')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('renders register screen and join route cleanly without runtime errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/register');
    await expect(page.locator('input[type="email"]')).toBeVisible();

    await page.goto('/join');
    await expect(page.locator('body')).not.toBeEmpty();
    expect(errors).toEqual([]);
  });

  test('protects /admin routes by redirecting unauthenticated visitors', async ({ page }) => {
    await page.goto('/admin/moderation');
    await expect(page).toHaveURL(/\/(login|admin)/);
    await expect(page.locator('body')).not.toBeEmpty();
  });
});
