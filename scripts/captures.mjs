// Captures d'écran de l'appli (foyer exemple), mobile et bureau : node scripts/captures.mjs [dossier]
import { chromium, devices } from 'playwright';
import { mkdirSync } from 'node:fs';

const out = process.argv[2] ?? 'captures';
mkdirSync(out, { recursive: true });
const base = process.env.URL ?? 'http://localhost:4173/';
const browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});

async function shoot(name, opts, steps) {
  const ctx = await browser.newContext({ ...opts, locale: 'fr-FR', timezoneId: 'Europe/Paris' });
  const page = await ctx.newPage();
  await page.clock.install({ time: new Date('2026-11-23T09:30:00+01:00') });
  await page.goto(base);
  await steps(page);
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${out}/${name}.png` });
  await ctx.close();
}

const demo = async (p) => p.getByRole('button', { name: 'Découvrir avec un foyer exemple' }).click();
const tab = (label) => async (p) => {
  await demo(p);
  await p.getByRole('link', { name: label }).click();
};
const phone = { ...devices['iPhone 15 Pro'] };
const dark = { ...phone, colorScheme: 'dark' };

await shoot('01-accueil', phone, async () => {});
await shoot('02-aujourdhui', phone, demo);
await shoot('03-detail', phone, async (p) => {
  await demo(p);
  await p.locator('.task-main').first().click();
});
await shoot('04-semaine', phone, tab('Semaine'));
await shoot('05-equilibre', phone, tab('Équilibre'));
await shoot('06-entretien-maison', phone, tab('Entretien'));
await shoot('07-entretien-voiture', phone, async (p) => {
  await tab('Entretien')(p);
  await p.getByRole('tab', { name: /Clio/ }).click();
});
await shoot('08-foyer', phone, tab('Foyer'));
await shoot('09-nouvelle-tache', phone, async (p) => {
  await demo(p);
  await p.getByRole('button', { name: 'Nouvelle tâche' }).click();
});
await shoot('10-bibliotheque', phone, async (p) => {
  await demo(p);
  await p.getByRole('button', { name: 'Nouvelle tâche' }).click();
  await p.getByRole('button', { name: /bibliothèque/ }).click();
});
await shoot('11-sombre-aujourdhui', dark, demo);
await shoot('12-sombre-equilibre', dark, tab('Équilibre'));
await shoot('13-bureau', { viewport: { width: 1280, height: 820 }, deviceScaleFactor: 1 }, tab('Équilibre'));
await shoot('14-accueil-membres', phone, async (p) => {
  await p.getByRole('button', { name: 'Créer notre foyer' }).click();
});
await browser.close();
console.log(`Captures écrites dans ${out}/`);
