import { describe, expect, it } from 'vitest';
import { emptyState } from '../../src/domain/initial';
import { reducer, type Action } from '../../src/domain/reducer';
import type { AppState } from '../../src/domain/types';
import { codeFromHash, formatCode, inviteLink, newCode, normalizeCode } from '../../src/sync/code';
import { SyncEngine } from '../../src/sync/engine';
import { foyerAdapter } from '../../src/sync/foyer';
import { parseMeta, type SyncMeta } from '../../src/sync/meta';
import { decode, encode, firebaseTransport, keyOf, nodeName } from '../../src/sync/transports/firebase';
import { MemoryHub } from '../../src/sync/transports/memoire';
import { newer, stable, type SyncStatus } from '../../src/sync/types';
import { TODAY, household, member, task } from './helpers';

/** Un téléphone : son état, son moteur, et un réveil réglable pour départager les écritures. */
class Phone {
  state: AppState;
  clock = 1_000;
  statuses: SyncStatus[] = [];
  saved: SyncMeta | null = null;
  readonly engine: SyncEngine<AppState>;

  constructor(hub: MemoryHub, device: string, phase: SyncMeta['phase'], state: AppState = emptyState()) {
    this.state = state;
    this.engine = new SyncEngine<AppState>({
      adapter: foyerAdapter,
      transport: hub.transport(),
      meta: { code: 'ABCDEFGHJKMN', device, phase, revs: {}, pending: [] },
      saveMeta: (m) => (this.saved = structuredClone(m)),
      onRemote: (apply) => {
        this.state = apply(this.state);
        this.engine.local(this.state);
      },
      onStatus: (s) => this.statuses.push(s),
      now: () => this.clock,
    });
    this.engine.start(this.state);
  }

  do(a: Action): void {
    this.clock += 10;
    this.state = reducer(this.state, a);
    this.engine.local(this.state);
  }

  task(id: string) {
    return this.state.tasks.find((t) => t.id === id);
  }
}

let seq = 0;
const fait = (p: Phone, taskId: string, by: string): Action => ({ type: 'task/complete', taskId, by, completionId: `c${++seq}`, at: p.clock, today: TODAY });

function pair(): { hub: MemoryHub; a: Phone; b: Phone } {
  const hub = new MemoryHub();
  const a = new Phone(hub, 'tel-a', 'creer', { ...household([task('t1'), task('t2', { title: 'Poubelles' })]), settings: { ...household().settings, householdName: 'Famille Yankam', me: 'kev' } });
  // Awa installe Foyer : son téléphone est encore à l'accueil.
  const b = new Phone(hub, 'tel-b', 'rejoindre');
  return { hub, a, b };
}

describe('rejoindre un foyer', () => {
  it('depuis l’accueil : reçoit membres, tâches et nom, et l’accueil est terminé', () => {
    const { a, b } = pair();
    expect(b.state.settings.onboarded).toBe(true);
    expect(b.state.settings.householdName).toBe('Famille Yankam');
    expect(b.state.members.map((m) => m.id)).toEqual(a.state.members.map((m) => m.id));
    expect(b.state.tasks.map((t) => t.title)).toEqual(['Tâche t1', 'Poubelles']);
    // « Qui suis-je » reste propre au téléphone.
    expect(b.state.settings.me).toBeNull();
    expect(b.engine.meta.phase).toBe('actif');
  });

  it('un téléphone déjà installé remplace son foyer par celui qu’il rejoint', () => {
    const hub = new MemoryHub();
    new Phone(hub, 'tel-a', 'creer', household([task('t1')]));
    const solo = { ...emptyState(), members: [member('zoe')], tasks: [task('perso', { assign: { mode: 'fixe', pool: ['zoe'], current: 'zoe' } })], settings: { ...emptyState().settings, onboarded: true, me: 'zoe' } };
    const b = new Phone(hub, 'tel-b', 'rejoindre', solo);
    expect(b.state.members.map((m) => m.id)).toEqual(['kev', 'awa']);
    expect(b.state.tasks.map((t) => t.id)).toEqual(['t1']);
    expect(b.state.settings.me).toBeNull();
    expect(hub.docs.get('tache:perso')).toBeUndefined();
  });

  it('signale un code inconnu sans rien changer', () => {
    const hub = new MemoryHub();
    const b = new Phone(hub, 'tel-b', 'rejoindre');
    const avant = b.state;
    expect(b.statuses).toContain('introuvable');
    expect(b.state).toBe(avant);
  });

  it('un téléphone encore à l’accueil ne crée rien sur le serveur', () => {
    const hub = new MemoryHub();
    new Phone(hub, 'tel-a', 'creer');
    expect(hub.docs.size).toBe(0);
  });
});

describe('en direct', () => {
  it('une tâche faite chez l’un est faite chez l’autre : échéance, tour et points', () => {
    const { a, b } = pair();
    a.do(fait(a, 't1', 'kev'));
    expect(b.task('t1')!.due).toBe(a.task('t1')!.due);
    expect(b.task('t1')!.assign.current).toBe('awa');
    expect(b.state.log.map((c) => c.by)).toEqual(['kev']);
    b.do(fait(b, 't1', 'awa'));
    expect(a.state.log.map((c) => c.by)).toEqual(['kev', 'awa']);
    expect(a.task('t1')!.assign.current).toBe('kev');
  });

  it('deux réalisations au même moment sur deux tâches : les deux comptent partout', () => {
    const { a, b } = pair();
    a.do(fait(a, 't1', 'kev'));
    b.do(fait(b, 't2', 'awa'));
    const qui = (p: Phone) => p.state.log.map((c) => `${c.taskId}:${c.by}`).sort();
    expect(qui(a)).toEqual(['t1:kev', 't2:awa']);
    expect(qui(b)).toEqual(qui(a));
  });

  it('annuler une réalisation l’annule partout', () => {
    const { a, b } = pair();
    a.do(fait(a, 't1', 'kev'));
    const id = a.state.log[0]!.id;
    b.do({ type: 'task/undo', completionId: id });
    expect(a.state.log).toEqual([]);
    expect(a.task('t1')!.due).toBe(TODAY);
  });

  it('membres, biens et réglages partagés ; thème et « moi » restent sur le téléphone', () => {
    const { a, b } = pair();
    a.do({ type: 'member/add', member: member('lea', { role: 'ado', availability: 0.5 }) });
    a.do({ type: 'asset/add', asset: { id: 'auto', name: 'La voiture', kind: 'voiture', emoji: '🚗', odometer: [] } });
    a.do({ type: 'asset/odometer', id: 'auto', date: TODAY, km: 42000 });
    a.do({ type: 'settings/update', patch: { theme: 'sombre', householdName: 'Les Yankam' } });
    expect(b.state.members.map((m) => m.id)).toContain('lea');
    expect(b.state.assets[0]!.odometer).toEqual([{ date: TODAY, km: 42000 }]);
    expect(b.state.settings.householdName).toBe('Les Yankam');
    expect(b.state.settings.theme).toBe('auto');
    b.do({ type: 'settings/update', patch: { me: 'awa' } });
    expect(a.state.settings.me).toBe('kev');
  });

  it('retirer un membre se propage, et le téléphone de ce membre n’est plus « à lui »', () => {
    const { a, b } = pair();
    b.do({ type: 'settings/update', patch: { me: 'awa' } });
    a.do({ type: 'member/remove', id: 'awa' });
    expect(b.state.members.map((m) => m.id)).toEqual(['kev']);
    expect(b.state.settings.me).toBeNull();
  });

  it('sur la même tâche, la modification la plus récente gagne partout', () => {
    const { a, b } = pair();
    a.do({ type: 'task/update', id: 't1', patch: { title: 'Vaisselle' } });
    b.clock = a.clock + 100;
    b.do({ type: 'task/update', id: 't1', patch: { title: 'Lave-vaisselle' } });
    expect(a.task('t1')!.title).toBe('Lave-vaisselle');
    expect(b.task('t1')!.title).toBe('Lave-vaisselle');
  });

  it('une tâche supprimée n’est pas ressuscitée par un écho', () => {
    const { a, b } = pair();
    a.do({ type: 'task/delete', id: 't2' });
    expect(b.task('t2')).toBeUndefined();
    b.do({ type: 'task/update', id: 't1', patch: { note: 'ok' } });
    expect(a.task('t2')).toBeUndefined();
  });

  it('ce qui est fait hors ligne part au retour du réseau, même après redémarrage', () => {
    const { hub, a } = pair();
    hub.online = false;
    a.do(fait(a, 't2', 'kev'));
    expect(a.saved?.pending.some((k) => k.startsWith('fait:'))).toBe(true);
    a.engine.dispose();
    hub.reconnect();
    const relance = new SyncEngine<AppState>({ adapter: foyerAdapter, transport: hub.transport(), meta: parseMeta(JSON.stringify(a.saved))!, saveMeta: () => undefined, onRemote: () => undefined, onStatus: () => undefined });
    relance.start(a.state);
    expect([...hub.docs.keys()].some((k) => k.startsWith('fait:'))).toBe(true);
  });

  it('ignore une donnée abîmée ou inconnue sans s’arrêter', () => {
    const { hub, a, b } = pair();
    hub.transport().send([
      { key: 'tache:x', rev: { at: 9e12, device: 'z' }, data: { pas: 'une tâche' } },
      { key: 'fait:y', rev: { at: 9e12, device: 'z' }, data: 'texte' },
      { key: 'inconnu:1', rev: { at: 9e12, device: 'z' }, data: { a: 1 } },
      { key: 'foyer', rev: { at: 9e12, device: 'z' }, data: { name: 3 } },
    ]);
    a.do(fait(a, 't1', 'kev'));
    expect(b.state.log).toHaveLength(1);
    expect(b.state.tasks).toHaveLength(2);
    expect(b.state.settings.householdName).toBe('Famille Yankam');
  });
});

describe('adaptateur Foyer', () => {
  it('ordonne membres et biens avant les tâches, puis les réalisations', () => {
    const keys = ['fait:1', 'tache:1', 'bien:1', 'membre:1', 'foyer', 'zzz'];
    expect([...keys].sort((x, y) => foyerAdapter.rank(x) - foyerAdapter.rank(y))).toEqual(['foyer', 'membre:1', 'bien:1', 'tache:1', 'fait:1', 'zzz']);
  });

  it('valide chaque type de document', () => {
    expect(foyerAdapter.accepts('membre:kev', member('kev'))).toBe(true);
    expect(foyerAdapter.accepts('membre:kev', { id: 'kev' })).toBe(false);
    expect(foyerAdapter.accepts('tache:t1', task('t1', { assign: { mode: 'rotation', pool: ['inconnu'], current: 'inconnu' } }))).toBe(true);
    expect(foyerAdapter.accepts('foyer', { name: 'X' })).toBe(true);
    expect(foyerAdapter.accepts('bien:a', { id: 'a' })).toBe(false);
    expect(foyerAdapter.accepts('autre', {})).toBe(false);
  });
});

describe('outils', () => {
  it('révisions : la plus récente gagne, l’appareil départage', () => {
    expect(newer({ at: 2, device: 'a' }, { at: 1, device: 'z' })).toBe(true);
    expect(newer({ at: 1, device: 'b' }, { at: 1, device: 'a' })).toBe(true);
    expect(newer({ at: 1, device: 'a' }, { at: 1, device: 'a' })).toBe(false);
    expect(newer({ at: 1, device: 'a' }, undefined)).toBe(true);
  });

  it('JSON stable quel que soit l’ordre des clés', () => {
    expect(stable({ b: 1, a: { d: 2, c: [3, { f: 1, e: 2 }] } })).toBe(stable({ a: { c: [3, { e: 2, f: 1 }], d: 2 }, b: 1 }));
  });

  it('code du foyer : alphabet sans ambiguïté, saisie tolérante, lien d’invitation', () => {
    const code = newCode();
    expect(code).toMatch(/^[2-9A-HJKMNP-Z]{12}$/);
    expect(normalizeCode(` ${formatCode(code).toLowerCase()} `)).toBe(code);
    expect(normalizeCode('ABCD-EFGH-IJK0')).toBeNull();
    expect(codeFromHash(new URL(inviteLink('https://exemple.fr/kevfoyer/#foyer', code)).hash)).toBe(code);
    expect(codeFromHash('#foyer')).toBeNull();
  });

  it('métadonnées : lecture défensive', () => {
    expect(parseMeta(null)).toBeNull();
    expect(parseMeta('{oups')).toBeNull();
    expect(parseMeta('{"code":"A","device":"d","revs":{"k":{"at":"x"}},"pending":["k",3]}')).toEqual({ code: 'A', device: 'd', phase: 'actif', revs: {}, pending: ['k'] });
  });

  it('format de la base : aller-retour et noms de nœuds sûrs', () => {
    const d = { key: 'tache:a', rev: { at: 3, device: 'x' }, data: { title: 'Linge' } };
    expect(decode(d.key, encode(d))).toEqual(d);
    expect(decode('k', { at: 1, device: 'x', data: '{oups' })).toBeNull();
    const bizarre = 'a.b$c#d[e]f/g%h';
    expect(nodeName(bizarre)).not.toMatch(/[.$#[\]/]/);
    expect(keyOf(nodeName(bizarre))).toBe(bizarre);
  });

  it('écrit dans la collection « foyer » en un seul PATCH', async () => {
    const appels: { url: string; method: string }[] = [];
    const t = firebaseTransport('https://base.example/', 'foyer', 'ABCDEFGHJKMN', {
      fetch: (url, init) => {
        appels.push({ url, method: init.method });
        return Promise.resolve({ ok: true, status: 200 });
      },
    });
    await t.send([{ key: 'fait:1', rev: { at: 1, device: 'a' }, data: null }]);
    expect(appels).toEqual([{ url: 'https://base.example/foyer/ABCDEFGHJKMN/docs.json', method: 'PATCH' }]);
  });
});
