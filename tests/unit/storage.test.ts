import { describe, expect, it } from 'vitest';
import { done, household, run, task } from './helpers';
import { BACKUP_KEY, KEY, load, save, type KV } from '../../src/storage/persist';
import { migrate, validateState } from '../../src/storage/schema';
import { exportJSON, importJSON } from '../../src/storage/backup';
import { SCHEMA_VERSION } from '../../src/domain/initial';

function memory(): KV & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) };
}

describe('sauvegarde', () => {
  it('aller-retour sans perte', () => {
    const s = run(household(), done('t1', 'kev'));
    const kv = memory();
    expect(save(kv, s)).toBe('ok');
    const r = load(kv);
    expect(r.source).toBe('principale');
    expect(r.state).toEqual(s);
    expect(r.warnings).toEqual([]);
  });

  it('garde la version précédente en secours et s\'en sert si la principale est corrompue', () => {
    const kv = memory();
    save(kv, household());
    save(kv, run(household(), done('t1', 'kev')));
    kv.data.set(KEY, '{pas du json');
    const r = load(kv);
    expect(r.source).toBe('secours');
    expect(r.state!.log).toHaveLength(0);
    expect(r.warnings).toContain('Restauré depuis la copie de secours');
  });

  it('mémoire pleine : libère le secours pour sauver l\'état courant', () => {
    const kv = memory();
    kv.data.set(BACKUP_KEY, 'vieux');
    let calls = 0;
    const full: KV = {
      getItem: kv.getItem,
      removeItem: kv.removeItem!,
      setItem: (k, v) => {
        if (calls++ < 1) throw new DOMException('plein', 'QuotaExceededError');
        kv.setItem(k, v);
      },
    };
    expect(save(full, household())).toBe('ok');
    expect(kv.data.has(BACKUP_KEY)).toBe(false);
  });

  it('nouvel appareil : rien à charger', () => {
    expect(load(memory())).toMatchObject({ state: null, source: 'neuve' });
  });
});

describe('validation', () => {
  it('écarte les éléments abîmés un par un', () => {
    const raw = JSON.parse(JSON.stringify(household([task('ok'), task('bad', { title: '' })])));
    raw.members.push({ id: 'x' });
    raw.log = [{ id: 'l1', date: 'hier' }];
    const r = validateState(raw);
    expect(r.state!.tasks.map((t) => t.id)).toEqual(['ok']);
    expect(r.state!.members).toHaveLength(2);
    expect(r.warnings).toHaveLength(3);
  });

  it('borne les valeurs et nettoie les références', () => {
    const raw = JSON.parse(JSON.stringify(household([task('t', { effort: 99, assetId: 'nulle-part', assign: { mode: 'magie' as never, pool: ['kev', 'fantome'], current: 'fantome' } })])));
    raw.tasks[0].recurrence = { kind: 'weeks', every: 0, weekdays: [9, 1, 1, 'x'] };
    const t = validateState(raw).state!.tasks[0]!;
    expect(t.effort).toBe(5);
    expect(t.assetId).toBeNull();
    expect(t.assign).toEqual({ mode: 'rotation', pool: ['kev'], current: null });
    expect(t.recurrence).toEqual({ kind: 'weeks', every: 1, weekdays: [1] });
  });

  it('migre un prototype v0', () => {
    const m = migrate({ chores: [{ id: 'a' }], history: [] });
    expect(m.version).toBe(SCHEMA_VERSION);
    expect(m.tasks).toEqual([{ id: 'a' }]);
  });

  it('prévient pour une sauvegarde d\'une version future', () => {
    expect(validateState({ version: 99, members: [] }).warnings[0]).toMatch(/plus récente/);
  });

  it('refuse ce qui n\'est pas un objet', () => {
    expect(validateState([]).state).toBeNull();
    expect(validateState(null).state).toBeNull();
  });
});

describe('export / import', () => {
  it('aller-retour par fichier', () => {
    const s = run(household(), done('t1', 'awa'));
    expect(importJSON(exportJSON(s, 1)).state).toEqual(s);
  });
  it('messages clairs pour un fichier illisible ou vide', () => {
    expect(importJSON('coucou').warnings[0]).toMatch(/lisible/);
    expect(importJSON('{}').warnings[0]).toMatch(/vide/);
  });
});
