import type { AppState, Asset, Member } from '../domain/types';
import { emptyState } from '../domain/initial';
import { reducer } from '../domain/reducer';
import { fromTemplate } from '../domain/tasks';
import { addDays } from '../domain/dates';
import { TEMPLATES } from './templates';

/** Foyer exemple, avec six semaines d'historique simulé (déterministe pour une date donnée). */

const MEMBERS: Member[] = [
  { id: 'kevin', name: 'Kevin', color: 0, emoji: '🦊', role: 'adulte', availability: 1 },
  { id: 'awa', name: 'Awa', color: 2, emoji: '🦉', role: 'adulte', availability: 0.8 },
  { id: 'leo', name: 'Léo', color: 1, emoji: '🐸', role: 'ado', availability: 0.5 },
  { id: 'ines', name: 'Inès', color: 5, emoji: '🐰', role: 'enfant', availability: 0.3 },
];

const KEYS = ['vaisselle', 'repas', 'menus', 'courses', 'poubelles', 'tri', 'aspirateur', 'serpilliere', 'sdb', 'wc', 'machine', 'etendre', 'draps', 'frigo', 'factures', 'cartables', 'bain', 'ecole-mots', 'jouets', 'plantes', 'gamelles', 'chaudiere', 'detecteurs', 'hotte', 'detartrage', 'vidange', 'pneus-pression', 'controle-technique', 'lave-glace'];

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

export function buildDemo(today: string): AppState {
  const start = addDays(today, -42);
  const assets: Asset[] = [
    { id: 'maison', name: 'La maison', kind: 'maison', emoji: '🏠', odometer: [] },
    { id: 'clio', name: 'La Clio', kind: 'voiture', emoji: '🚗', odometer: [{ date: start, km: 61200 }] },
  ];
  let n = 0;
  const tasks = KEYS.map((k) => TEMPLATES.find((t) => t.key === k)!).map((tpl) =>
    fromTemplate(tpl, MEMBERS, { id: `demo-${tpl.key}`, today: start, at: 0, by: n++ % 3 === 0 ? 'awa' : 'kevin', assetId: tpl.category === 'voiture' ? 'clio' : tpl.category === 'maison' ? 'maison' : null, odometer: 61200 }),
  );
  const vid = tasks.find((t) => t.id === 'demo-vidange')!;
  vid.kmLast = 48900;

  let s: AppState = { ...emptyState(), members: MEMBERS, tasks, assets, settings: { householdName: 'La maison des Yankam', theme: 'auto', me: 'kevin', onboarded: true } };
  const rand = rng(today.split('-').reduce((a, b) => a * 31 + Number(b), 7));
  for (let d = start; d < today; d = addDays(d, 1)) {
    for (const t of s.tasks) {
      if (t.due === null || t.due > d) continue;
      // Kevin en fait un peu plus que sa part : l'écran Équilibre a quelque chose à dire.
      const r = rand();
      if (r > 0.88) continue;
      const helper = r < 0.24 && t.assign.pool.includes('kevin') ? 'kevin' : (t.assign.current ?? 'kevin');
      s = reducer(s, { type: 'task/complete', taskId: t.id, by: helper, completionId: `h-${t.id}-${d}`, at: new Date(`${d}T19:00:00`).getTime(), today: d });
    }
    if (d.endsWith('5') || d.endsWith('0')) s = reducer(s, { type: 'asset/odometer', id: 'clio', date: d, km: 61200 + Math.round(38 * (42 - (Date.parse(today) - Date.parse(d)) / 86_400_000)) });
  }
  // Entretiens : échéances étalées (dont une en retard) pour donner vie aux jauges.
  const dues: Record<string, number> = { 'demo-chaudiere': 64, 'demo-controle-technique': 17, 'demo-vidange': 190, 'demo-hotte': -4, 'demo-detartrage': 12, 'demo-detecteurs': 41 };
  s = { ...s, tasks: s.tasks.map((t) => (dues[t.id] !== undefined ? { ...t, due: addDays(today, dues[t.id]!) } : t)) };
  // Ce matin, la journée a déjà commencé.
  for (const id of ['demo-poubelles', 'demo-gamelles', 'demo-cartables', 'demo-machine']) {
    const t = s.tasks.find((x) => x.id === id);
    if (t?.due && t.due <= today) s = reducer(s, { type: 'task/complete', taskId: id, by: t.assign.current ?? 'awa', completionId: `m-${id}`, at: new Date(`${today}T08:00:00`).getTime(), today });
  }
  return s;
}
