import { describe, expect, it } from 'vitest';
import { PACKS, TEMPLATES } from '../../src/data/templates';
import { buildDemo } from '../../src/data/demo';
import { validateState } from '../../src/storage/schema';
import { fromTemplate, defaultPool } from '../../src/domain/tasks';
import { member, TODAY } from './helpers';

describe('bibliothèque de tâches', () => {
  it('clés uniques, efforts et durées plausibles, chaque pack fourni', () => {
    expect(new Set(TEMPLATES.map((t) => t.key)).size).toBe(TEMPLATES.length);
    for (const t of TEMPLATES) {
      expect(t.effort).toBeGreaterThanOrEqual(1);
      expect(t.effort).toBeLessThanOrEqual(5);
      expect(t.minutes).toBeGreaterThan(0);
    }
    for (const p of PACKS) expect(TEMPLATES.some((t) => t.pack === p)).toBe(true);
  });

  it('les enfants ne reçoivent que les petites tâches, jamais la charge mentale', () => {
    const ms = [member('a'), member('t', { role: 'ado' }), member('e', { role: 'enfant' })];
    expect(defaultPool(ms, { effort: 1, category: 'animaux', mental: false })).toEqual(['a', 't', 'e']);
    expect(defaultPool(ms, { effort: 3, category: 'sols', mental: false })).toEqual(['a', 't']);
    expect(defaultPool(ms, { effort: 1, category: 'organisation', mental: true })).toEqual(['a']);
    expect(defaultPool([member('e', { role: 'enfant' })], { effort: 3, category: 'sols' })).toEqual(['e']);
  });

  it('une tâche créée depuis un modèle est prête à l\'emploi', () => {
    const t = fromTemplate(TEMPLATES.find((x) => x.key === 'vidange')!, [member('a')], { id: 'v', today: TODAY, at: 0, by: 'a', assetId: 'car', odometer: 50000 });
    expect(t).toMatchObject({ due: '2026-12-01', kmEvery: 15000, kmLast: 50000, assetId: 'car', mental: true, assign: { mode: 'equilibre', current: 'a' } });
  });
});

describe('foyer exemple', () => {
  const demo = buildDemo(TODAY);
  it('est un état valide qui survit à la validation', () => {
    const r = validateState(JSON.parse(JSON.stringify(demo)));
    expect(r.warnings).toEqual([]);
    expect(r.state).toEqual(demo);
  });
  it('contient six semaines d\'historique et une matinée entamée', () => {
    expect(demo.log.length).toBeGreaterThan(200);
    expect(demo.log.some((c) => c.date === TODAY)).toBe(true);
    expect(demo.log.every((c) => c.date <= TODAY)).toBe(true);
  });
  it('est déterministe pour une date donnée', () => {
    expect(buildDemo(TODAY)).toEqual(demo);
  });
});
