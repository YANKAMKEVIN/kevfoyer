import type { AppState, Completion, Id, ISODate, Member, Task } from './types';
import { addDays, mondayOf } from './dates';

/** Équilibre du foyer : qui fait quoi, et qui y pense. */

export interface MemberLoad {
  memberId: Id;
  points: number;
  count: number;
  /** Points des tâches de charge mentale (anticiper, prévoir, penser à). */
  mentalPoints: number;
  /** Part réelle des points (0..1). */
  share: number;
  /** Part cible d'après la disponibilité (0..1). */
  target: number;
}

export function inWindow(log: readonly Completion[], from: ISODate, to: ISODate): Completion[] {
  return log.filter((c) => c.date >= from && c.date <= to);
}

/** Part cible de chaque membre, proportionnelle à sa disponibilité. */
export function targets(members: readonly Member[]): Map<Id, number> {
  const total = members.reduce((n, m) => n + m.availability, 0);
  return new Map(members.map((m) => [m.id, total > 0 ? m.availability / total : 1 / Math.max(1, members.length)]));
}

export function loads(members: readonly Member[], log: readonly Completion[], from: ISODate, to: ISODate): MemberLoad[] {
  const window = inWindow(log, from, to);
  const totalPoints = window.reduce((n, c) => n + c.points, 0);
  const t = targets(members);
  return members.map((m) => {
    const mine = window.filter((c) => c.by === m.id);
    const points = mine.reduce((n, c) => n + c.points, 0);
    return {
      memberId: m.id,
      points,
      count: mine.length,
      mentalPoints: mine.filter((c) => c.mental).reduce((n, c) => n + c.points, 0),
      share: totalPoints > 0 ? points / totalPoints : 0,
      target: t.get(m.id) ?? 0,
    };
  });
}

/** Points par membre sur les `weeks` dernières semaines (de la plus ancienne à la courante). */
export function weeklyHistory(members: readonly Member[], log: readonly Completion[], today: ISODate, weeks = 8): { weekOf: ISODate; points: Record<Id, number> }[] {
  const out: { weekOf: ISODate; points: Record<Id, number> }[] = [];
  const thisMonday = mondayOf(today);
  for (let i = weeks - 1; i >= 0; i--) {
    const weekOf = addDays(thisMonday, -7 * i);
    const points: Record<Id, number> = Object.fromEntries(members.map((m) => [m.id, 0]));
    for (const c of inWindow(log, weekOf, addDays(weekOf, 6))) if (c.by in points) points[c.by]! += c.points;
    out.push({ weekOf, points });
  }
  return out;
}

/** Charge normalisée récente : points des 28 derniers jours divisés par la disponibilité. */
export function normalizedLoad(state: Pick<AppState, 'members' | 'log'>, memberId: Id, today: ISODate): number {
  const m = state.members.find((x) => x.id === memberId);
  const from = addDays(today, -27);
  const pts = state.log.filter((c) => c.by === memberId && c.date >= from && c.date <= today).reduce((n, c) => n + c.points, 0);
  return pts / Math.max(0.1, m?.availability ?? 1);
}

function lastDidThis(log: readonly Completion[], taskId: Id, memberId: Id): number {
  for (let i = log.length - 1; i >= 0; i--) {
    const c = log[i]!;
    if (c.taskId === taskId && c.by === memberId) return c.at;
  }
  return -1;
}

/**
 * Qui prend la prochaine occurrence ?
 * - rotation : le suivant dans l'ordre du tour, après la personne qui vient de la faire ;
 * - equilibre : la personne du groupe la moins chargée (relativement à sa disponibilité), puis celle qui l'a faite le moins récemment ;
 * - fixe : inchangé ; libre : personne en particulier.
 */
export function nextAssignee(state: Pick<AppState, 'members' | 'log'>, task: Task, doneBy: Id | null, today: ISODate): Id | null {
  const valid = new Set(state.members.map((m) => m.id));
  const pool = task.assign.pool.filter((id) => valid.has(id));
  switch (task.assign.mode) {
    case 'libre':
      return null;
    case 'fixe':
      return task.assign.current && valid.has(task.assign.current) ? task.assign.current : (pool[0] ?? null);
    case 'rotation': {
      if (pool.length === 0) return null;
      const ref = doneBy && pool.includes(doneBy) ? doneBy : task.assign.current;
      const i = ref ? pool.indexOf(ref) : -1;
      return pool[(i + 1) % pool.length]!;
    }
    case 'equilibre': {
      if (pool.length === 0) return null;
      const scored = pool.map((id, order) => ({ id, order, load: normalizedLoad(state, id, today), last: lastDidThis(state.log, task.id, id) }));
      scored.sort((a, b) => a.load - b.load || a.last - b.last || a.order - b.order);
      return scored[0]!.id;
    }
  }
}

/** Phrase de synthèse pour l'écran Équilibre. */
export function insight(members: readonly Member[], ls: readonly MemberLoad[]): string {
  const total = ls.reduce((n, l) => n + l.points, 0);
  if (total === 0 || members.length < 2) return 'Cochez quelques tâches : l\'équilibre du foyer apparaîtra ici.';
  const worst = [...ls].sort((a, b) => b.share - b.target - (a.share - a.target))[0]!;
  const gap = worst.share - worst.target;
  const name = members.find((m) => m.id === worst.memberId)?.name ?? '';
  if (Math.abs(gap) < 0.08) return 'Bel équilibre : chacun porte sa part, à quelques points près.';
  return `${name} porte ${Math.round(worst.share * 100)} % des points pour une part visée de ${Math.round(worst.target * 100)} %. Le mode « équilibre » lui laissera souffler.`;
}
