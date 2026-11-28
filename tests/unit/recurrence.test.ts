import { describe, expect, it } from 'vitest';
import type { Recurrence } from '../../src/domain/types';
import { describe as label, firstDue, intervalDays, nextDue, nextOnSchedule, occurrences } from '../../src/domain/recurrence';

describe('récurrences', () => {
  it('tous les n jours, calendrier ou après réalisation', () => {
    const rec = { kind: 'days', every: 3 } as Recurrence;
    expect(nextDue(rec, 'calendrier', '2026-11-23', '2026-11-23')).toBe('2026-11-26');
    // En retard : le calendrier repart de la date de réalisation (on ne cumule pas les retards).
    expect(nextDue(rec, 'calendrier', '2026-11-20', '2026-11-23')).toBe('2026-11-26');
    expect(nextDue(rec, 'apres', '2026-11-20', '2026-11-22')).toBe('2026-11-25');
  });

  it('certains jours de la semaine', () => {
    const rec = { kind: 'weeks', every: 1, weekdays: [1, 4] } as Recurrence; // mardi, vendredi
    expect(nextOnSchedule(rec, '2026-11-23')).toBe('2026-11-24');
    expect(nextOnSchedule(rec, '2026-11-24')).toBe('2026-11-27');
    expect(nextOnSchedule(rec, '2026-11-27')).toBe('2026-12-01');
  });

  it('une semaine sur deux reste calée sur la semaine d\'origine', () => {
    const rec = { kind: 'weeks', every: 2, weekdays: [2] } as Recurrence; // mercredi
    expect(nextDue(rec, 'calendrier', '2026-11-25', '2026-11-25')).toBe('2026-12-09');
    // Fait avec deux jours de retard : on retombe sur le mercredi prévu, pas une semaine décalée.
    expect(nextDue(rec, 'calendrier', '2026-11-25', '2026-11-27')).toBe('2026-12-09');
  });

  it('fait en avance : l\'échéance suivante reste au calendrier', () => {
    const rec = { kind: 'weeks', every: 1, weekdays: [5] } as Recurrence; // samedi
    expect(nextDue(rec, 'calendrier', '2026-11-28', '2026-11-26')).toBe('2026-12-05');
  });

  it('chaque mois à jour fixe, avec fin de mois', () => {
    expect(nextOnSchedule({ kind: 'months', every: 1, day: 5 }, '2026-11-02')).toBe('2026-11-05');
    expect(nextOnSchedule({ kind: 'months', every: 1, day: 5 }, '2026-11-05')).toBe('2026-12-05');
    expect(nextOnSchedule({ kind: 'months', every: 1, day: 31 }, '2027-01-31')).toBe('2027-02-28');
    expect(nextDue({ kind: 'months', every: 12, day: 1 }, 'apres', '2026-01-01', '2026-03-10')).toBe('2027-03-10');
  });

  it('ponctuelle : plus d\'échéance après réalisation', () => {
    expect(nextDue({ kind: 'once' }, 'calendrier', '2026-11-23', '2026-11-23')).toBeNull();
  });

  it('première échéance', () => {
    expect(firstDue({ kind: 'weeks', every: 1, weekdays: [0] }, '2026-11-23')).toBe('2026-11-23');
    expect(firstDue({ kind: 'weeks', every: 1, weekdays: [3] }, '2026-11-23')).toBe('2026-11-26');
    expect(firstDue({ kind: 'months', every: 1, day: 5 }, '2026-11-23')).toBe('2026-12-05');
    expect(firstDue({ kind: 'days', every: 4 }, '2026-11-23')).toBe('2026-11-23');
  });

  it('projette les occurrences d\'une période', () => {
    const rec = { kind: 'weeks', every: 1, weekdays: [1, 4] } as Recurrence;
    expect(occurrences(rec, 'calendrier', '2026-11-24', '2026-11-23', '2026-12-06')).toEqual(['2026-11-24', '2026-11-27', '2026-12-01', '2026-12-04']);
    expect(occurrences({ kind: 'days', every: 1 }, 'apres', '2026-11-20', '2026-11-23', '2026-11-25')).toEqual(['2026-11-23', '2026-11-24', '2026-11-25']);
    expect(occurrences({ kind: 'once' }, 'calendrier', null, '2026-11-23', '2026-11-30')).toEqual([]);
  });

  it('intervalle nominal', () => {
    expect(intervalDays({ kind: 'weeks', every: 1, weekdays: [1, 4] })).toBe(4);
    expect(intervalDays({ kind: 'months', every: 12, day: 1 })).toBe(365);
  });

  it('libellés lisibles', () => {
    expect(label({ kind: 'days', every: 1 })).toBe('Chaque jour');
    expect(label({ kind: 'days', every: 3 })).toBe('Tous les 3 jours');
    expect(label({ kind: 'weeks', every: 1, weekdays: [1, 4] })).toBe('Chaque mar, ven');
    expect(label({ kind: 'weeks', every: 2, weekdays: [2] })).toBe('Une semaine sur deux · mer');
    expect(label({ kind: 'months', every: 1, day: 1 })).toBe('Chaque mois, le 1er');
    expect(label({ kind: 'months', every: 12, day: 1 })).toBe('Chaque année');
    expect(label({ kind: 'months', every: 24, day: 1 })).toBe('Tous les 2 ans');
  });
});
