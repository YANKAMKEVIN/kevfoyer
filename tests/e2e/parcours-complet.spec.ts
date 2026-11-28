import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: new Date('2026-11-23T09:30:00+01:00') });
});

test('parcours complet : installer le foyer, partager, cocher, retrouver après relance', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Créer notre foyer' }).click();
  await page.getByLabel('Nom du foyer').fill('Chez nous');
  await page.getByLabel('Prénom du membre 1').fill('Kevin');
  await page.getByRole('button', { name: "Ajouter quelqu'un" }).click();
  await page.getByLabel('Prénom du membre 2').fill('Awa');
  await page.getByRole('button', { name: "Ajouter quelqu'un" }).click();
  await page.getByLabel('Prénom du membre 3').fill('Inès');
  await page.getByLabel('Rôle du membre 3').selectOption('enfant');
  await page.getByRole('button', { name: 'Continuer' }).click();
  await page.getByRole('button', { name: /La voiture/ }).click();
  await page.getByRole('button', { name: "C'est parti" }).click();

  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Lundi 23 novembre');
  await expect(page.getByText('Chez nous')).toBeVisible();

  // Cocher la première tâche : elle quitte la liste et un remerciement s'affiche.
  const first = page.locator('.task-card').first();
  const title = await first.locator('.task-title').innerText();
  await first.getByRole('button', { name: /comme fait/ }).click();
  await expect(page.getByRole('status')).toContainText('pt');
  await expect(page.locator('#h-fait')).toBeVisible();

  // Une tâche à soi, faite par quelqu'un d'autre.
  await page.locator('.task-card:not(.is-done) .task-main').first().click();
  await page.getByRole('dialog').getByRole('button', { name: 'Fait par Awa' }).click();
  await expect(page.getByRole('status')).toContainText('Awa');

  // Persistance : tout est encore là après un rechargement.
  await page.waitForTimeout(400);
  await page.reload();
  await expect(page.locator('.done-row')).toHaveCount(2);
  await expect(page.locator('.done-row').first()).toBeVisible();
  expect(await page.locator('.done-row .task-title').allInnerTexts()).toContain(title);

  // Équilibre : les points apparaissent.
  await page.getByRole('link', { name: 'Équilibre' }).click();
  await page.getByRole('radio', { name: '7 jours' }).click();
  await expect(page.locator('.member-loads li')).toHaveCount(3);
  await expect(page.locator('.insight')).not.toContainText('Cochez');

  // Semaine : la charge prévue est répartie.
  await page.getByRole('link', { name: 'Semaine' }).click();
  await expect(page.locator('.fc-row')).toHaveCount(3);
  await page.getByRole('tab').nth(3).click();
  await expect(page.getByRole('heading', { name: /Jeudi 26 novembre/ })).toBeVisible();
});

test('entretien : relever le compteur de la voiture', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Découvrir avec un foyer exemple' }).click();
  await page.getByRole('link', { name: 'Entretien' }).click();
  await page.getByRole('tab', { name: /Clio/ }).click();
  await page.getByRole('button', { name: 'Relever le compteur' }).click();
  await page.getByLabel('Kilométrage au compteur').fill('64000');
  await page.getByRole('button', { name: 'OK' }).click();
  await expect(page.locator('.odo-km')).toHaveText('64 000 km');
  await expect(page.getByText("relevé aujourd'hui")).toBeVisible();
});

test('bibliothèque : ajouter plusieurs tâches d\'un coup', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Découvrir avec un foyer exemple' }).click();
  await page.getByRole('button', { name: 'Nouvelle tâche' }).click();
  await page.getByRole('button', { name: /bibliothèque/ }).click();
  await page.getByLabel('Chercher une tâche').fill('haie');
  await page.getByRole('button', { name: /Tailler la haie/ }).click();
  await page.getByLabel('Chercher une tâche').fill('tonte');
  await page.getByLabel('Chercher une tâche').fill('Tondre');
  await page.getByRole('button', { name: /Tondre la pelouse/ }).click();
  await page.getByRole('button', { name: 'Ajouter 2 tâches' }).click();
  await expect(page.getByRole('status')).toContainText('2 tâches ajoutées');
  await page.getByRole('link', { name: 'Foyer' }).click();
  await expect(page.getByText('Tailler la haie')).toBeVisible();
});

test('sauvegarde : export puis import sur un appareil neuf', async ({ page, browser }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Découvrir avec un foyer exemple' }).click();
  await page.getByRole('link', { name: 'Foyer' }).click();
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Exporter' }).click()]);
  const path = await download.path();

  const other = await browser.newPage();
  await other.goto('/');
  await other.getByRole('button', { name: 'Créer notre foyer' }).click();
  await other.getByLabel('Prénom du membre 1').fill('Test');
  await other.getByRole('button', { name: 'Continuer' }).click();
  await other.getByRole('button', { name: "C'est parti" }).click();
  await other.getByRole('link', { name: 'Foyer' }).click();
  await other.getByLabel('Fichier de sauvegarde').setInputFiles(path);
  await expect(other.getByRole('status')).toContainText('4 membres');
  await expect(other.getByRole('heading', { name: 'La maison des Yankam' })).toBeVisible();
});
