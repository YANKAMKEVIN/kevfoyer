import type { AppState, Completion } from '../domain/types';
import { LOG_LIMIT } from '../domain/reducer';
import { asset as checkAsset, completion as checkCompletion, member as checkMember, task as checkTask } from '../storage/schema';
import type { Adapter, Change } from './types';

/**
 * Ce que Foyer partage entre les téléphones de la maison :
 * - `foyer`          nom du foyer
 * - `membre:<id>`    membres (rôle, disponibilité…)
 * - `tache:<id>`     chaque tâche (échéance, tour, attribution)
 * - `fait:<id>`      chaque réalisation : l'équilibre des points est le même partout
 * - `bien:<id>`      maison, voiture et relevés kilométriques
 * Restent propres au téléphone : « qui suis-je » et le thème.
 */

/** Les membres d'une tâche sont vérifiés à l'application, pas à la réception (ils peuvent arriver après). */
const ANY_MEMBER = { has: () => true } as unknown as Set<string>;

function kind(key: string): string {
  return key.split(':', 1)[0] ?? '';
}

function validate(key: string, data: unknown): unknown {
  switch (kind(key)) {
    case 'foyer':
      return data && typeof data === 'object' && typeof (data as { name?: unknown }).name === 'string' ? { name: (data as { name: string }).name.slice(0, 60) } : null;
    case 'membre':
      return checkMember(data);
    case 'tache':
      return checkTask(data, ANY_MEMBER);
    case 'fait':
      return checkCompletion(data);
    case 'bien':
      return checkAsset(data);
    default:
      return null;
  }
}

const RANKS: Record<string, number> = { foyer: 0, membre: 1, bien: 2, tache: 3, fait: 4 };

function upsert<T extends { id: string }>(arr: readonly T[], value: T): T[] {
  return arr.some((x) => x.id === value.id) ? arr.map((x) => (x.id === value.id ? value : x)) : [...arr, value];
}

function applyOne(s: AppState, c: Change): AppState {
  const id = c.key.slice(c.key.indexOf(':') + 1);
  switch (kind(c.key)) {
    case 'foyer': {
      const v = c.data === null ? null : (validate(c.key, c.data) as { name: string } | null);
      return v ? { ...s, settings: { ...s.settings, householdName: v.name } } : s;
    }
    case 'membre': {
      if (c.data === null) return { ...s, members: s.members.filter((m) => m.id !== id), settings: s.settings.me === id ? { ...s.settings, me: null } : s.settings };
      const m = checkMember(c.data);
      return m ? { ...s, members: upsert(s.members, m) } : s;
    }
    case 'tache': {
      if (c.data === null) return { ...s, tasks: s.tasks.filter((t) => t.id !== id) };
      const t = checkTask(c.data, ANY_MEMBER);
      return t ? { ...s, tasks: upsert(s.tasks, t) } : s;
    }
    case 'fait': {
      if (c.data === null) return { ...s, log: s.log.filter((x) => x.id !== id) };
      const f = checkCompletion(c.data);
      if (!f) return s;
      const log: Completion[] = upsert(s.log, f)
        .sort((a, b) => a.at - b.at)
        .slice(-LOG_LIMIT);
      return { ...s, log };
    }
    case 'bien': {
      if (c.data === null) return { ...s, assets: s.assets.filter((a) => a.id !== id) };
      const a = checkAsset(c.data);
      return a ? { ...s, assets: upsert(s.assets, a) } : s;
    }
    default:
      return s;
  }
}

export const foyerAdapter: Adapter<AppState> = {
  extract(s) {
    const m = new Map<string, unknown>();
    // Un téléphone encore à l'accueil n'a rien à partager.
    if (!s.settings.onboarded) return m;
    m.set('foyer', { name: s.settings.householdName });
    for (const x of s.members) m.set(`membre:${x.id}`, x);
    for (const t of s.tasks) m.set(`tache:${t.id}`, t);
    for (const f of s.log) m.set(`fait:${f.id}`, f);
    for (const a of s.assets) m.set(`bien:${a.id}`, a);
    return m;
  },
  accepts: (key, data) => validate(key, data) !== null,
  rank: (key) => RANKS[kind(key)] ?? 9,
  apply(s, changes) {
    const next = changes.reduce(applyOne, s);
    // Rejoindre un foyer existant tient lieu d'accueil guidé.
    return !next.settings.onboarded && next.members.length > 0 ? { ...next, settings: { ...next.settings, onboarded: true } } : next;
  },
};
