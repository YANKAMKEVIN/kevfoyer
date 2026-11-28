import { describe, expect, it } from 'vitest';
import { task, TODAY } from './helpers';
import type { Asset } from '../../src/domain/types';
import { DEFAULT_KM_PER_DAY, effectiveDue, estimateKm, formatKm, health, kmDueDate, kmPerDay, kmRemaining } from '../../src/domain/maintenance';

const car = (odometer: Asset['odometer']): Asset => ({ id: 'car', name: 'Clio', kind: 'voiture', emoji: '🚗', odometer });

describe('entretien', () => {
  it('kilométrage quotidien estimé sur les relevés', () => {
    expect(kmPerDay(car([]))).toBe(DEFAULT_KM_PER_DAY);
    expect(kmPerDay(car([{ date: '2026-11-01', km: 1000 }, { date: '2026-11-05', km: 1400 }]))).toBe(DEFAULT_KM_PER_DAY);
    expect(kmPerDay(car([{ date: '2026-10-01', km: 10000 }, { date: '2026-11-20', km: 12500 }]))).toBe(50);
  });

  it('extrapole le compteur', () => {
    const c = car([{ date: '2026-10-01', km: 10000 }, { date: '2026-11-20', km: 12500 }]);
    expect(estimateKm(c, '2026-11-23')).toBe(12650);
    expect(estimateKm(car([]), TODAY)).toBeNull();
  });

  it('échéance kilométrique et échéance effective', () => {
    const c = car([{ date: '2026-10-01', km: 10000 }, { date: '2026-11-20', km: 12500 }]);
    const vidange = task('v', { assetId: 'car', kmEvery: 5000, kmLast: 10000, due: '2027-10-01', recurrence: { kind: 'months', every: 12, day: 1 } });
    expect(kmRemaining(vidange, c, TODAY)).toBe(2350);
    expect(kmDueDate(vidange, c, TODAY)).toBe('2027-01-09');
    expect(effectiveDue(vidange, c, TODAY)).toBe('2027-01-09');
    expect(effectiveDue({ ...vidange, due: '2026-12-01' }, c, TODAY)).toBe('2026-12-01');
    expect(effectiveDue({ ...vidange, kmEvery: null }, c, TODAY)).toBe('2027-10-01');
  });

  it('jauge de santé', () => {
    const t = task('h', { recurrence: { kind: 'months', every: 3, day: 1 }, due: '2027-02-21' });
    expect(health(t, undefined, TODAY).state).toBe('ok');
    expect(health({ ...t, due: '2026-11-28' }, undefined, TODAY).state).toBe('bientot');
    const late = health({ ...t, due: '2026-11-01' }, undefined, TODAY);
    expect(late).toMatchObject({ state: 'retard', ratio: 0 });
    expect(health({ ...t, due: null }, undefined, TODAY).state).toBe('ok');
  });

  it('formate les kilomètres', () => {
    expect(formatKm(15000)).toBe('15 000 km');
  });
});
