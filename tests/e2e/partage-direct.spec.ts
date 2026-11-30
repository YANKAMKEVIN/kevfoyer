import { devices, expect, test, type Browser, type Page } from '@playwright/test';

/**
 * Deux téléphones (deux navigateurs séparés, chacun sa mémoire) reliés par un faux serveur
 * tenu par le test : il stocke les documents comme la base Firebase et les rediffuse à l'autre.
 * L'appli publiée n'a pas ce crochet : elle passe par Firebase.
 */
type Doc = { key: string; rev: { at: number; device: string }; data: unknown };

class FauxServeur {
  readonly docs = new Map<string, Doc>();
  readonly pages = new Set<Page>();
  enPanne = new Set<Page>();

  async telephone(browser: Browser): Promise<Page> {
    const context = await browser.newContext({ ...devices['Pixel 7'], locale: 'fr-FR', timezoneId: 'Europe/Paris' });
    const page = await context.newPage();
    await page.exposeBinding('__kfEnvoyer', async ({ page: source }, docs: Doc[]) => {
      if (this.enPanne.has(source)) throw new Error('hors ligne');
      for (const d of docs) this.docs.set(d.key, d);
      for (const p of this.pages) if (p !== source && !this.enPanne.has(p)) await p.evaluate((ds) => window.__kfRecevoir?.(ds), docs).catch(() => undefined);
    });
    await page.exposeBinding('__kfTout', () => [...this.docs.values()]);
    await page.addInitScript(() => {
      window.__kevfoyerTransport = () => ({
        send: (docs) => window.__kfEnvoyer(docs),
        listen(onBatch, onStatus) {
          window.__kfRecevoir = (docs) => onBatch({ docs, initial: false });
          onStatus('en-ligne');
          void window.__kfTout().then((docs) => onBatch({ docs, initial: true }));
          return () => (window.__kfRecevoir = undefined);
        },
      });
    });
    this.pages.add(page);
    return page;
  }
}

declare global {
  interface Window {
    __kevfoyerTransport?: (code: string) => {
      send(docs: Doc[]): Promise<void>;
      listen(onBatch: (b: { docs: Doc[]; initial: boolean }) => void, onStatus: (s: string) => void): () => void;
    };
    __kfEnvoyer(docs: Doc[]): Promise<void>;
    __kfTout(): Promise<Doc[]>;
    __kfRecevoir?: ((docs: Doc[]) => void) | undefined;
  }
}

async function creerFoyer(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Créer notre foyer' }).click();
  await page.getByLabel('Nom du foyer').fill('Chez nous');
  await page.getByLabel('Prénom du membre 1').fill('Kevin');
  await page.getByRole('button', { name: "Ajouter quelqu'un" }).click();
  await page.getByLabel('Prénom du membre 2').fill('Awa');
  await page.getByRole('button', { name: 'Continuer' }).click();
  await page.getByRole('button', { name: "C'est parti" }).click();
  await expect(page.locator('.task-card').first()).toBeVisible();
}

test('le même foyer en direct sur deux téléphones', async ({ browser }) => {
  const serveur = new FauxServeur();
  const kevin = await serveur.telephone(browser);
  const awa = await serveur.telephone(browser);

  // Kevin installe le foyer puis le partage.
  await creerFoyer(kevin);
  await kevin.getByRole('link', { name: 'Foyer' }).click();
  await kevin.getByRole('button', { name: 'Partager le foyer' }).click();
  await expect(kevin.getByTestId('sync-status')).toHaveAttribute('data-status', 'en-ligne');
  const code = (await kevin.getByTestId('sync-code').textContent())!.trim();
  expect(code).toMatch(/^[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/);

  // Awa ouvre le lien d'invitation sur un téléphone neuf : pas d'accueil à refaire.
  await awa.goto(`/#rejoindre=${code}`);
  await expect(awa.getByTestId('sync-join-code')).toHaveValue(code);
  await awa.getByRole('button', { name: 'Rejoindre', exact: true }).click();
  await expect(awa.getByRole('heading', { name: 'Chez nous' })).toBeVisible();
  await expect(awa.getByTestId('sync-status')).toHaveAttribute('data-status', 'en-ligne');
  await awa.getByRole('group', { name: 'Qui utilise ce téléphone ?' }).getByRole('button', { name: /Awa/ }).click();
  await expect(awa.getByRole('group', { name: 'Qui utilise ce téléphone ?' })).toHaveCount(0);
  await expect(awa.locator('.me-tag')).toHaveCount(1);
  await kevin.getByRole('link', { name: "Aujourd'hui" }).click();
  const taches = await kevin.locator('.task-card').count();
  await awa.getByRole('link', { name: "Aujourd'hui" }).click();
  await expect(awa.locator('.task-card')).toHaveCount(taches);

  // Kevin coche une tâche : elle est faite chez Awa aussi.
  await kevin.locator('.task-card').first().getByRole('button', { name: /comme fait/ }).click();
  await expect(awa.locator('.done-row')).toHaveCount(1);

  // Hors ligne : Awa continue, tout part au retour du réseau.
  serveur.enPanne.add(awa);
  await awa.locator('.task-card:not(.is-done)').first().getByRole('button', { name: /comme fait/ }).click();
  await expect(awa.locator('.done-row')).toHaveCount(2);
  await kevin.waitForTimeout(300);
  await expect(kevin.locator('.done-row')).toHaveCount(1);
  serveur.enPanne.delete(awa);
  await awa.waitForTimeout(400);
  await awa.reload();
  await expect(kevin.locator('.done-row')).toHaveCount(2);

  // L'équilibre est le même sur les deux téléphones.
  for (const p of [kevin, awa]) {
    await p.getByRole('link', { name: 'Équilibre' }).click();
    await p.getByRole('radio', { name: '7 jours' }).click();
  }
  await expect(awa.locator('.member-loads')).toHaveText((await kevin.locator('.member-loads').textContent())!);
});

test('un code inconnu depuis l’accueil ramène à l’accueil sans rien créer', async ({ browser }) => {
  const serveur = new FauxServeur();
  const page = await serveur.telephone(browser);
  await page.goto('/');
  await page.getByRole('button', { name: 'Rejoindre un foyer déjà créé' }).click();
  await page.getByTestId('sync-join-code').fill('2345-6789-ABCD');
  await page.getByRole('button', { name: 'Rejoindre', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Foyer introuvable' })).toBeVisible();
  await page.getByRole('button', { name: 'Revenir à l’accueil' }).click();
  await expect(page.getByRole('button', { name: 'Créer notre foyer' })).toBeVisible();
  expect(serveur.docs.size).toBe(0);
});
