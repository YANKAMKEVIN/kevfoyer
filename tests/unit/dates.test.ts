import { describe, expect, it } from 'vitest';
import { addDays, addMonths, diffDays, isISO, longDate, mondayOf, relativeDay, shortDate, weekday } from '../../src/domain/dates';

describe('dates calendaires', () => {
  it('ajoute des jours en traversant les mois et le changement d\'heure', () => {
    expect(addDays('2026-10-24', 2)).toBe('2026-10-26');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });
  it('calcule les écarts en jours', () => {
    expect(diffDays('2026-11-30', '2026-11-23')).toBe(7);
    expect(diffDays('2026-03-30', '2026-03-28')).toBe(2);
  });
  it('numérote les jours du lundi (0) au dimanche (6)', () => {
    expect(weekday('2026-11-23')).toBe(0);
    expect(weekday('2026-11-29')).toBe(6);
    expect(mondayOf('2026-11-29')).toBe('2026-11-23');
  });
  it('ramène les fins de mois courtes', () => {
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonths('2028-01-31', 1)).toBe('2028-02-29');
    expect(addMonths('2026-11-15', 2, 31)).toBe('2027-01-31');
  });
  it('valide les dates ISO', () => {
    expect(isISO('2026-11-23')).toBe(true);
    expect(isISO('23/11/2026')).toBe(false);
    expect(isISO(42)).toBe(false);
  });
  it('formate en français', () => {
    expect(longDate('2026-12-01')).toBe('mardi 1er décembre');
    expect(shortDate('2026-02-14')).toBe('14 févr.');
    expect(relativeDay('2026-11-23', '2026-11-23')).toBe("aujourd'hui");
    expect(relativeDay('2026-11-24', '2026-11-23')).toBe('demain');
    expect(relativeDay('2026-11-20', '2026-11-23')).toBe('il y a 3 j');
    expect(relativeDay('2026-11-26', '2026-11-23')).toBe('jeudi');
    expect(relativeDay('2026-12-10', '2026-11-23')).toBe('dans 17 j');
  });
});
