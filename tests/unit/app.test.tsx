import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/preact';
import { StoreProvider } from '../../src/ui/store';
import { App } from '../../src/ui/App';
import { buildDemo } from '../../src/data/demo';
import { toISO } from '../../src/domain/dates';
import type { KV } from '../../src/storage/persist';
import { KEY } from '../../src/storage/persist';

function memory(): KV & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) };
}

function mount(kv = memory(), withDemo = true) {
  window.location.hash = '';
  const initial = withDemo ? buildDemo(toISO(new Date())) : undefined;
  render(
    <StoreProvider kv={kv} {...(initial ? { initial } : {})}>
      <App />
    </StoreProvider>,
  );
  return kv;
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('application', () => {
  it('accueil : créer un foyer en deux étapes', async () => {
    const kv = mount(memory(), false);
    fireEvent.click(screen.getByRole('button', { name: 'Créer notre foyer' }));
    fireEvent.input(screen.getByLabelText('Prénom du membre 1'), { target: { value: 'Kevin' } });
    fireEvent.click(screen.getByRole('button', { name: /Ajouter quelqu'un/ }));
    fireEvent.input(screen.getByLabelText('Prénom du membre 2'), { target: { value: 'Awa' } });
    fireEvent.click(screen.getByRole('button', { name: 'Continuer' }));
    fireEvent.click(screen.getByRole('button', { name: /La voiture/ }));
    fireEvent.click(screen.getByRole('button', { name: "C'est parti" }));
    expect(await screen.findByText('Le foyer de Kevin')).toBeTruthy();
    await waitFor(() => expect(JSON.parse(kv.data.get(KEY)!).members).toHaveLength(2));
    const saved = JSON.parse(kv.data.get(KEY)!);
    expect(saved.assets.map((a: { kind: string }) => a.kind)).toEqual(['voiture']);
    expect(saved.tasks.length).toBeGreaterThan(20);
  });

  it('cocher une tâche crédite la personne et propose d\'annuler', async () => {
    mount();
    const before = screen.getAllByRole('button', { name: /comme fait/ }).length;
    fireEvent.click(screen.getAllByRole('button', { name: /comme fait/ })[0]!);
    await waitFor(() => expect(screen.getAllByRole('button', { name: /comme fait/ }).length).toBe(before - 1), { timeout: 2000 });
    expect(screen.getByRole('status').textContent).toMatch(/pt/);
    fireEvent.click(within(screen.getByRole('status')).getByRole('button', { name: 'Annuler' }));
    await waitFor(() => expect(screen.getAllByRole('button', { name: /comme fait/ }).length).toBe(before));
  });

  it('détail : choisir qui l\'a faite', async () => {
    mount();
    fireEvent.click(screen.getAllByRole('button', { name: /, détails$/ })[0]!);
    const dialog = screen.getByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: /Inès/ }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('status').textContent).toMatch(/Inès/);
  });

  it('créer une tâche personnalisée', async () => {
    mount();
    fireEvent.click(screen.getByRole('button', { name: 'Nouvelle tâche' }));
    fireEvent.input(screen.getByLabelText('Nom de la tâche'), { target: { value: 'Laver les vitres' } });
    fireEvent.click(screen.getByRole('radio', { name: 'Mois' }));
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter' }));
    window.location.hash = '#foyer';
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    expect(await screen.findByText('Laver les vitres')).toBeTruthy();
  });

  it('navigue entre les cinq écrans', async () => {
    mount();
    for (const [hash, title] of [
      ['#semaine', 'Charge prévue'],
      ['#equilibre', 'Qui fait quoi ?'],
      ['#entretien', 'Relever le compteur'],
      ['#foyer', 'Les membres'],
    ] as const) {
      window.location.hash = hash;
      window.dispatchEvent(new HashChangeEvent('hashchange'));
      if (hash === '#entretien') fireEvent.click(await screen.findByRole('tab', { name: /Clio/ }));
      expect(await screen.findByText(title)).toBeTruthy();
    }
  });

  it('relevé du compteur refusé s\'il recule', async () => {
    mount();
    window.location.hash = '#entretien';
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    fireEvent.click(await screen.findByRole('tab', { name: /Clio/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Relever le compteur' }));
    fireEvent.input(screen.getByLabelText('Kilométrage au compteur'), { target: { value: '100' } });
    fireEvent.click(screen.getByRole('button', { name: 'OK' }));
    expect(screen.getByRole('status').textContent).toMatch(/indiquait déjà/);
  });

  it('reprend une sauvegarde existante', async () => {
    const kv = memory();
    kv.data.set(KEY, JSON.stringify(buildDemo(toISO(new Date()))));
    mount(kv, false);
    expect(await screen.findByText('La maison des Yankam')).toBeTruthy();
  });
});
