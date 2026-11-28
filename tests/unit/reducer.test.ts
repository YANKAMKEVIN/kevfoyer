import { describe, expect, it } from 'vitest';
import { done, household, member, run, task, TODAY } from './helpers';
import { reducer } from '../../src/domain/reducer';

describe('réalisation d\'une tâche', () => {
  it('crédite la personne, avance l\'échéance et passe le tour', () => {
    const s = run(household(), done('t1', 'kev'));
    expect(s.log).toHaveLength(1);
    expect(s.log[0]).toMatchObject({ by: 'kev', points: 2, date: TODAY, lateDays: 0 });
    expect(s.tasks[0]!.due).toBe('2026-11-24');
    expect(s.tasks[0]!.assign.current).toBe('awa');
  });

  it('quelqu\'un qui donne un coup de main reçoit les points, et le tour repart après lui', () => {
    const s = run(household([task('t1', { assign: { mode: 'rotation', pool: ['kev', 'awa', 'lou'], current: 'kev' } })]), { type: 'member/add', member: member('lou') }, done('t1', 'awa'));
    expect(s.log[0]!.by).toBe('awa');
    expect(s.tasks[0]!.assign.current).toBe('lou');
  });

  it('compte les jours de retard', () => {
    const s = run(household([task('t1', { due: '2026-11-20' })]), done('t1', 'kev'));
    expect(s.log[0]!.lateDays).toBe(3);
  });

  it('ignore les membres inconnus et les tâches archivées', () => {
    const base = household([task('t1'), task('t2', { archived: true })]);
    expect(run(base, done('t1', 'inconnu'))).toBe(base);
    expect(run(base, done('t2', 'kev'))).toBe(base);
  });

  it('annuler restaure l\'échéance et la personne en charge', () => {
    const s1 = run(household(), done('t1', 'kev'));
    const s2 = reducer(s1, { type: 'task/undo', completionId: s1.log[0]!.id });
    expect(s2.log).toHaveLength(0);
    expect(s2.tasks[0]!.due).toBe(TODAY);
    expect(s2.tasks[0]!.assign.current).toBe('kev');
  });

  it('une tâche ponctuelle disparaît des échéances une fois faite', () => {
    const s = run(household([task('t1', { recurrence: { kind: 'once' } })]), done('t1', 'kev'));
    expect(s.tasks[0]!.due).toBeNull();
  });

  it('mode fixe : toujours la même personne', () => {
    const s = run(household([task('t1', { assign: { mode: 'fixe', pool: ['kev', 'awa'], current: 'awa' } })]), done('t1', 'kev'));
    expect(s.tasks[0]!.assign.current).toBe('awa');
  });

  it('mode libre : personne en particulier', () => {
    const s = run(household([task('t1', { assign: { mode: 'libre', pool: ['kev', 'awa'], current: null } })]), done('t1', 'kev'));
    expect(s.tasks[0]!.assign.current).toBeNull();
  });
});

describe('report et saut', () => {
  it('reporter décale depuis aujourd\'hui si la tâche est en retard', () => {
    const s = reducer(household([task('t1', { due: '2026-11-20' })]), { type: 'task/snooze', taskId: 't1', days: 2, today: TODAY });
    expect(s.tasks[0]!.due).toBe('2026-11-25');
  });
  it('sauter une occurrence ne crédite personne et garde le tour', () => {
    const s = reducer(household([task('t1', { due: '2026-11-20', recurrence: { kind: 'days', every: 2 } })]), { type: 'task/skip', taskId: 't1', today: TODAY });
    expect(s.log).toHaveLength(0);
    expect(s.tasks[0]!.due).toBe('2026-11-24');
    expect(s.tasks[0]!.assign.current).toBe('kev');
  });
});

describe('membres', () => {
  it('retirer un membre le sort des tours et réattribue ses tâches', () => {
    const s = run(household(), { type: 'settings/update', patch: { me: 'kev' } }, { type: 'member/remove', id: 'kev' });
    expect(s.members.map((m) => m.id)).toEqual(['awa']);
    expect(s.tasks[0]!.assign).toMatchObject({ pool: ['awa'], current: 'awa' });
    expect(s.settings.me).toBeNull();
  });
  it('la disponibilité reste entre 10 % et 100 %', () => {
    const s = reducer(household(), { type: 'member/update', id: 'kev', patch: { availability: 3 } });
    expect(s.members[0]!.availability).toBe(1);
    const s2 = reducer(s, { type: 'member/update', id: 'kev', patch: { availability: 0 } });
    expect(s2.members[0]!.availability).toBe(0.1);
  });
  it('attribuer une tâche à quelqu\'un hors du groupe l\'y ajoute', () => {
    const s = run(household([task('t1', { assign: { mode: 'rotation', pool: ['kev'], current: 'kev' } })]), { type: 'task/assign', taskId: 't1', memberId: 'awa' });
    expect(s.tasks[0]!.assign).toMatchObject({ pool: ['kev', 'awa'], current: 'awa' });
  });
});

describe('tâches et biens', () => {
  it('ajouter, modifier, archiver, supprimer', () => {
    let s = run(household([]), { type: 'task/add', task: task('a') }, { type: 'task/add', task: task('a') });
    expect(s.tasks).toHaveLength(1);
    s = reducer(s, { type: 'task/update', id: 'a', patch: { title: 'Vitres', effort: 9 } });
    expect(s.tasks[0]).toMatchObject({ title: 'Vitres', effort: 5 });
    s = reducer(s, { type: 'task/archive', id: 'a', archived: true });
    expect(s.tasks[0]!.archived).toBe(true);
    s = reducer(s, { type: 'task/delete', id: 'a' });
    expect(s.tasks).toHaveLength(0);
  });

  it('relevé kilométrique : trié, dédoublonné par date, et sert de référence aux entretiens km', () => {
    const car = { id: 'car', name: 'Clio', kind: 'voiture' as const, emoji: '🚗', odometer: [] };
    let s = run(household([task('vid', { assetId: 'car', kmEvery: 15000, kmLast: null })]), { type: 'asset/add', asset: car });
    s = run(s, { type: 'asset/odometer', id: 'car', date: '2026-11-20', km: 42000 }, { type: 'asset/odometer', id: 'car', date: '2026-11-01', km: 41000 }, { type: 'asset/odometer', id: 'car', date: '2026-11-20', km: 42100 });
    expect(s.assets[0]!.odometer).toEqual([
      { date: '2026-11-01', km: 41000 },
      { date: '2026-11-20', km: 42100 },
    ]);
    expect(s.tasks[0]!.kmLast).toBe(42000);
    expect(reducer(s, { type: 'asset/odometer', id: 'car', date: '2026-11-21', km: -5 })).toBe(s);
  });

  it('supprimer un bien détache ses tâches', () => {
    const s = run(household([task('t', { assetId: 'm' })]), { type: 'asset/add', asset: { id: 'm', name: 'Maison', kind: 'maison', emoji: '🏠', odometer: [] } }, { type: 'asset/remove', id: 'm' });
    expect(s.assets).toHaveLength(0);
    expect(s.tasks[0]!.assetId).toBeNull();
  });

  it('accueil : installe le foyer', () => {
    const s = reducer(household([]), { type: 'onboarding/complete', householdName: '  ', members: [member('zoe')], tasks: [task('x')], assets: [], me: 'zoe' });
    expect(s.settings).toMatchObject({ householdName: 'Notre foyer', me: 'zoe', onboarded: true });
    expect(s.members).toHaveLength(1);
  });
});
