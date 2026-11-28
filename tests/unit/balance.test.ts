import { describe, expect, it } from 'vitest';
import { done, household, member, run, task, TODAY } from './helpers';
import { insight, loads, nextAssignee, targets, weeklyHistory } from '../../src/domain/balance';

describe('équilibre', () => {
  it('parts cibles proportionnelles à la disponibilité', () => {
    const t = targets([member('a', { availability: 1 }), member('b', { availability: 0.5 })]);
    expect(t.get('a')).toBeCloseTo(2 / 3);
    expect(t.get('b')).toBeCloseTo(1 / 3);
  });

  it('additionne points, nombre et charge mentale par membre', () => {
    const s = run(household([task('t1', { effort: 3 }), task('t2', { effort: 1, mental: true, assign: { mode: 'fixe', pool: ['awa'], current: 'awa' } })]), done('t1', 'kev'), done('t2', 'awa'));
    const ls = loads(s.members, s.log, '2026-11-17', TODAY);
    expect(ls.find((l) => l.memberId === 'kev')).toMatchObject({ points: 3, count: 1, mentalPoints: 0, share: 0.75 });
    expect(ls.find((l) => l.memberId === 'awa')).toMatchObject({ points: 1, mentalPoints: 1, share: 0.25, target: 0.5 });
  });

  it('mode équilibre : la personne la moins chargée prend la suite', () => {
    const heavy = task('lourd', { effort: 5, assign: { mode: 'fixe', pool: ['kev'], current: 'kev' } });
    const eq = task('eq', { assign: { mode: 'equilibre', pool: ['kev', 'awa'], current: 'kev' } });
    const s = run(household([heavy, eq]), done('lourd', 'kev'));
    expect(nextAssignee(s, s.tasks[1]!, null, TODAY)).toBe('awa');
  });

  it('mode équilibre : tient compte de la disponibilité', () => {
    const s = run(household([task('a', { effort: 2, assign: { mode: 'fixe', pool: ['kev'], current: 'kev' } }), task('b', { effort: 2, assign: { mode: 'fixe', pool: ['awa'], current: 'awa' } })]), done('a', 'kev'), done('b', 'awa'), done('b', 'awa', '2026-11-24'));
    // Awa a fait 4 points mais travaille à 100 %, Kev 2 points à 25 % : Kev est le plus chargé relativement.
    const s2 = { ...s, members: s.members.map((m) => (m.id === 'kev' ? { ...m, availability: 0.25 } : m)) };
    expect(nextAssignee(s2, task('eq', { assign: { mode: 'equilibre', pool: ['kev', 'awa'], current: null } }), null, '2026-11-24')).toBe('awa');
  });

  it('mode équilibre : à charge égale, celui qui l\'a faite le moins récemment', () => {
    const eq = task('eq', { effort: 2, assign: { mode: 'equilibre', pool: ['kev', 'awa'], current: 'kev' } });
    const s = run(household([eq]), done('eq', 'kev'), done('eq', 'awa'));
    expect(nextAssignee(s, s.tasks[0]!, null, TODAY)).toBe('kev');
  });

  it('rotation : ignore les membres disparus', () => {
    const s = household([task('r', { assign: { mode: 'rotation', pool: ['kev', 'fantome', 'awa'], current: 'kev' } })]);
    expect(nextAssignee(s, s.tasks[0]!, 'kev', TODAY)).toBe('awa');
  });

  it('historique hebdomadaire', () => {
    const s = run(household(), done('t1', 'kev', '2026-11-16'), done('t1', 'awa', TODAY));
    const h = weeklyHistory(s.members, s.log, TODAY, 3);
    expect(h.map((w) => w.weekOf)).toEqual(['2026-11-09', '2026-11-16', '2026-11-23']);
    expect(h[1]!.points).toEqual({ kev: 2, awa: 0 });
    expect(h[2]!.points).toEqual({ kev: 0, awa: 2 });
  });

  it('phrase de synthèse', () => {
    const s = household();
    expect(insight(s.members, loads(s.members, [], TODAY, TODAY))).toMatch(/Cochez/);
    const s2 = run(household([task('t1', { assign: { mode: 'fixe', pool: ['kev'], current: 'kev' } })]), done('t1', 'kev'), done('t1', 'kev', '2026-11-24'));
    expect(insight(s2.members, loads(s2.members, s2.log, TODAY, '2026-11-24'))).toMatch(/Kev porte 100 %/);
  });
});

import { agenda, forecast, predictWho } from '../../src/domain/agenda';

describe('projection de la semaine', () => {
  it('prévoit la rotation sur les occurrences suivantes', () => {
    const t = task('r', { assign: { mode: 'rotation', pool: ['kev', 'awa'], current: 'awa' } });
    expect([0, 1, 2].map((k) => predictWho(t, k))).toEqual(['awa', 'kev', 'awa']);
    expect(predictWho({ ...t, assign: { ...t.assign, mode: 'equilibre' } }, 1)).toBeNull();
    expect(predictWho({ ...t, assign: { ...t.assign, mode: 'fixe' } }, 3)).toBe('awa');
    expect(predictWho({ ...t, assign: { ...t.assign, mode: 'libre' } }, 0)).toBeNull();
  });

  it('répartit les occurrences par jour et replace le retard à aujourd\'hui', () => {
    const daily = task('d', { due: '2026-11-20' });
    const weekly = task('w', { recurrence: { kind: 'weeks', every: 1, weekdays: [2] }, due: '2026-11-25', effort: 4 });
    const a = agenda([daily, weekly, task('x', { archived: true })], [], TODAY, 7, TODAY);
    expect(a.get(TODAY)!.map((s) => s.task.id)).toEqual(['d']);
    expect(a.get('2026-11-25')!.map((s) => s.task.id)).toEqual(['w', 'd']);
    expect([...a.values()].flat().filter((s) => s.task.id === 'd').map((s) => s.who)).toEqual(['kev', 'awa', 'kev', 'awa', 'kev', 'awa', 'kev']);
    const f = forecast(a.values());
    expect(f.byMember.get('kev')).toBe(4 * 2 + 4);
    expect(f.byMember.get('awa')).toBe(3 * 2);
  });

  it('garde le fil de la rotation pour une semaine future', () => {
    const daily = task('d', { assign: { mode: 'rotation', pool: ['kev', 'awa'], current: 'kev' } });
    const a = agenda([daily], [], '2026-11-30', 2, TODAY);
    // 7 occurrences cette semaine (kev, awa, …, kev) : lundi prochain revient à awa.
    expect(a.get('2026-11-30')![0]!.who).toBe('awa');
  });
});

describe('prévision équilibrée', () => {
  it('répartit les occurrences « équilibre » vers les moins chargés', () => {
    const eq = task('e', { effort: 3, assign: { mode: 'equilibre', pool: ['kev', 'awa'], current: 'kev' } });
    const s = household([eq]);
    const a = agenda(s.tasks, [], TODAY, 4, TODAY, s);
    expect([...a.values()].flat().map((x) => x.who)).toEqual(['kev', 'awa', 'kev', 'awa']);
  });
});
