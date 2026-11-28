import type { Asset, AssignMode, Id, ISODate, Member, Task } from './types';
import type { TaskTemplate } from '../data/templates';
import { firstDue } from './recurrence';
import { effectiveDue } from './maintenance';
import { diffDays } from './dates';

/** Fabrication de tâches et sélecteurs pour les écrans. */

export const clampEffort = (n: number): number => Math.min(5, Math.max(1, Math.round(n) || 1));

/** Les enfants ne reçoivent par défaut que les petites tâches du quotidien. */
export function defaultPool(members: readonly Member[], tpl: Pick<TaskTemplate, 'effort' | 'category' | 'mental'>): Id[] {
  const grown = members.filter((m) => m.role === 'adulte');
  const teens = members.filter((m) => m.role === 'ado');
  const kids = members.filter((m) => m.role === 'enfant');
  const heavy = tpl.mental || tpl.category === 'maison' || tpl.category === 'voiture' || tpl.category === 'organisation';
  const pool = [...grown, ...(heavy ? [] : teens), ...(!heavy && tpl.effort <= 1 ? kids : [])];
  return (pool.length > 0 ? pool : members).map((m) => m.id);
}

export function defaultMode(tpl: Pick<TaskTemplate, 'category' | 'mental' | 'effort'>): AssignMode {
  if (tpl.category === 'voiture' || tpl.category === 'maison') return 'equilibre';
  return tpl.effort >= 2 ? 'equilibre' : 'rotation';
}

export function fromTemplate(tpl: TaskTemplate, members: readonly Member[], ctx: { id: Id; today: ISODate; at: number; by: Id | null; assetId?: Id | null; odometer?: number | null }): Task {
  const pool = defaultPool(members, tpl);
  return {
    id: ctx.id,
    title: tpl.title,
    emoji: tpl.emoji,
    category: tpl.category,
    effort: tpl.effort,
    minutes: tpl.minutes,
    mental: tpl.mental ?? false,
    recurrence: tpl.recurrence,
    anchor: tpl.anchor,
    due: firstDue(tpl.recurrence, ctx.today),
    assign: { mode: defaultMode(tpl), pool, current: pool[0] ?? null },
    note: '',
    createdAt: ctx.at,
    createdBy: ctx.by,
    archived: false,
    assetId: ctx.assetId ?? null,
    kmEvery: tpl.kmEvery ?? null,
    kmLast: tpl.kmEvery ? (ctx.odometer ?? null) : null,
  };
}

export interface DueItem {
  task: Task;
  due: ISODate;
  /** Jours de retard (> 0) ou d'avance (< 0). */
  late: number;
}

/** Tâches à faire aujourd'hui (et en retard), triées : retard d'abord, puis effort décroissant. */
export function dueBy(tasks: readonly Task[], assets: readonly Asset[], today: ISODate): DueItem[] {
  const byId = new Map(assets.map((a) => [a.id, a]));
  const out: DueItem[] = [];
  for (const task of tasks) {
    if (task.archived) continue;
    const due = effectiveDue(task, task.assetId ? byId.get(task.assetId) : undefined, today);
    if (due === null || due > today) continue;
    out.push({ task, due, late: diffDays(today, due) });
  }
  return out.sort((a, b) => b.late - a.late || b.task.effort - a.task.effort || a.task.title.localeCompare(b.task.title, 'fr'));
}

