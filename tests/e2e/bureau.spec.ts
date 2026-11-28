import { expect, test } from '@playwright/test';

test('grand écran : navigation latérale et mise en page centrée', async ({ page }) => {
  await page.goto('/#equilibre');
  await page.getByRole('button', { name: 'Découvrir avec un foyer exemple' }).click();
  const nav = await page.getByRole('navigation').boundingBox();
  expect(nav!.width).toBeLessThan(120);
  const main = await page.locator('main').boundingBox();
  expect(main!.width).toBeLessThanOrEqual(600);
  await expect(page.getByRole('heading', { name: 'Qui fait quoi ?' })).toBeVisible();
});

test('aucune erreur dans la console sur les cinq écrans', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto('/');
  await page.getByRole('button', { name: 'Découvrir avec un foyer exemple' }).click();
  for (const name of ['Semaine', 'Équilibre', 'Entretien', 'Foyer', "Aujourd'hui"]) await page.getByRole('link', { name }).click();
  expect(errors).toEqual([]);
});
