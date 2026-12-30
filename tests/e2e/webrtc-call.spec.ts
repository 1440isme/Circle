import { test, expect } from '@playwright/test';
import { openChat, callButton } from './workspace';

test('Starts a voice room from the channel and leaves', async ({ page }) => {
  await openChat(page, 'audio');
  await callButton(page).click();
  const room = page.getByRole('dialog', { name: 'Voice Room' });
  await expect(room).toBeVisible();
  await room.getByRole('button', { name: 'Rời phòng' }).click();
  await expect(room).toBeHidden();
  await expect(callButton(page)).toBeEnabled();
});
