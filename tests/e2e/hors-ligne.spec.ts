import { expect, test } from '@playwright/test';

test('fonctionne hors ligne après la première visite', async ({ page, context }) => {
  await page.goto('/');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await page.getByRole('button', { name: 'Découvrir avec un foyer exemple' }).click();
  await page.waitForTimeout(400);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByText('La maison des Yankam')).toBeVisible();
  await context.setOffline(false);
});
