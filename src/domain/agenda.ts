import type { AppState, Asset, Id, ISODate, Task } from './types';
import { normalizedLoad } from './balance';
import { addDays, maxISO } from './dates';
import { occurrences } from './recurrence';
import { effectiveDue } from './maintenance';

/** Projection des prochains jours : quelles tâches tombent quand, et chez qui (prévision). */

export interface Slot {
  task: Task;
  date: ISODate;
  /** Personne prévue (null : qui veut, ou à décider par l'équilibre). */
  who: Id | null;
  /** Rang de l'occurrence (0 = la prochaine). */
  rank: number;
}

export function predictWho(task: Task, rank: number): Id | null {
  const { mode, pool, current } = task.assign;
  if (mode === 'libre') return null;
  if (mode === 'fixe' || rank === 0) return current;
  if (mode === 'equilibre' || pool.length === 0) return null;
  const i = current ? pool.indexOf(current) : -1;
  return pool[(Math.max(0, i) + rank) % pool.length] ?? null;
}

/**
 * `household` (facultatif) : simule le mode « équilibre » jour après jour — chaque occurrence va
 * à la personne la moins chargée (historique récent + charge déjà prévue, rapportés à la disponibilité).
 */
export function agenda(tasks: readonly Task[], assets: readonly Asset[], from: ISODate, days: number, today: ISODate, household?: Pick<AppState, 'members' | 'log'>): Map<ISODate, Slot[]> {
  const to = addDays(from, days - 1);
  const out = new Map<ISODate, Slot[]>();
  for (let i = 0; i < days; i++) out.set(addDays(from, i), []);
  const byId = new Map(assets.map((a) => [a.id, a]));
  for (const task of tasks) {
    if (task.archived) continue;
    const due = effectiveDue(task, task.assetId ? byId.get(task.assetId) : undefined, today);
    if (due === null) continue;
    // Une tâche en retard est replacée à aujourd'hui dans la projection.
    const start = maxISO(due, today);
    const dates = occurrences(task.recurrence, task.anchor, start, from, to);
    const skipped = start > from ? 0 : occurrences(task.recurrence, task.anchor, start, start, addDays(from, -1)).length;
    dates.forEach((date, k) => out.get(date)?.push({ task, date, who: predictWho(task, skipped + k), rank: skipped + k }));
  }
  if (household) balanceForecast(out, household, today);
  for (const list of out.values()) list.sort((a, b) => b.task.effort - a.task.effort || a.task.title.localeCompare(b.task.title, 'fr'));
  return out;
}

/** Points prévus par membre sur la période (les créneaux « à décider » sont comptés à part). */
export function forecast(slots: Iterable<Slot[]>): { byMember: Map<Id, number>; open: number } {
  const byMember = new Map<Id, number>();
  let open = 0;
  for (const list of slots)
    for (const s of list) {
      if (s.who) byMember.set(s.who, (byMember.get(s.who) ?? 0) + s.task.effort);
      else open += s.task.effort;
    }
  return { byMember, open };
}

function balanceForecast(out: Map<ISODate, Slot[]>, household: Pick<AppState, 'members' | 'log'>, today: ISODate): void {
  const avail = new Map(household.members.map((m) => [m.id, Math.max(0.1, m.availability)]));
  const load = new Map(household.members.map((m) => [m.id, normalizedLoad(household, m.id, today) * avail.get(m.id)!]));
  for (const list of out.values()) for (const s of list) if (s.who && load.has(s.who)) load.set(s.who, load.get(s.who)! + s.task.effort);
  for (const date of [...out.keys()].sort()) {
    for (const s of out.get(date)!) {
      if (s.who !== null || s.task.assign.mode !== 'equilibre') continue;
      const pool = s.task.assign.pool.filter((id) => load.has(id));
      if (pool.length === 0) continue;
      const best = pool.reduce((a, b) => (load.get(b)! / avail.get(b)! < load.get(a)! / avail.get(a)! ? b : a));
      s.who = best;
      load.set(best, load.get(best)! + s.task.effort);
    }
  }
}
