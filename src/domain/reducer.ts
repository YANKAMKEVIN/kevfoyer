import type { AppState, Asset, Completion, Id, ISODate, Member, Settings, Task } from './types';
import { addDays, diffDays } from './dates';
import { nextDue, nextOnSchedule } from './recurrence';
import { nextAssignee } from './balance';
import { estimateKm } from './maintenance';
import { clampEffort } from './tasks';

/** Toutes les modifications de l'état passent par ce réducteur pur (identifiants et dates fournis par l'appelant). */

export type Action =
  | { type: 'onboarding/complete'; householdName: string; members: Member[]; tasks: Task[]; assets: Asset[]; me: Id | null }
  | { type: 'member/add'; member: Member }
  | { type: 'member/update'; id: Id; patch: Partial<Omit<Member, 'id'>> }
  | { type: 'member/remove'; id: Id }
  | { type: 'task/add'; task: Task }
  | { type: 'task/addMany'; tasks: Task[] }
  | { type: 'task/update'; id: Id; patch: Partial<Omit<Task, 'id'>> }
  | { type: 'task/archive'; id: Id; archived: boolean }
  | { type: 'task/delete'; id: Id }
  | { type: 'task/complete'; taskId: Id; by: Id; completionId: Id; at: number; today: ISODate }
  | { type: 'task/undo'; completionId: Id }
  | { type: 'task/snooze'; taskId: Id; days: number; today: ISODate }
  | { type: 'task/skip'; taskId: Id; today: ISODate }
  | { type: 'task/assign'; taskId: Id; memberId: Id | null }
  | { type: 'asset/add'; asset: Asset }
  | { type: 'asset/update'; id: Id; patch: Partial<Omit<Asset, 'id' | 'odometer'>> }
  | { type: 'asset/remove'; id: Id }
  | { type: 'asset/odometer'; id: Id; date: ISODate; km: number }
  | { type: 'settings/update'; patch: Partial<Settings> }
  | { type: 'state/replace'; state: AppState };

/** Journal conservé : deux ans de réalisations au maximum. */
export const LOG_LIMIT = 4000;

const mapTask = (s: AppState, id: Id, f: (t: Task) => Task): AppState => ({ ...s, tasks: s.tasks.map((t) => (t.id === id ? f(t) : t)) });

function complete(s: AppState, a: Extract<Action, { type: 'task/complete' }>): AppState {
  const task = s.tasks.find((t) => t.id === a.taskId);
  if (!task || task.archived || !s.members.some((m) => m.id === a.by)) return s;
  const asset = task.assetId ? s.assets.find((x) => x.id === task.assetId) : undefined;
  const lateDays = task.due && task.due < a.today ? diffDays(a.today, task.due) : 0;
  const completion: Completion = {
    id: a.completionId,
    taskId: task.id,
    by: a.by,
    at: a.at,
    date: a.today,
    points: clampEffort(task.effort),
    mental: task.mental,
    category: task.category,
    title: task.title,
    lateDays,
    prev: { due: task.due, current: task.assign.current, kmLast: task.kmLast },
  };
  const log = [...s.log, completion].slice(-LOG_LIMIT);
  const next: Task = {
    ...task,
    due: nextDue(task.recurrence, task.anchor, task.due, a.today),
    kmLast: task.kmEvery && asset ? (estimateKm(asset, a.today) ?? task.kmLast) : task.kmLast,
  };
  next.assign = { ...task.assign, current: nextAssignee({ members: s.members, log }, next, a.by, a.today) };
  return { ...mapTask(s, task.id, () => next), log };
}

function undo(s: AppState, completionId: Id): AppState {
  const c = s.log.find((x) => x.id === completionId);
  if (!c) return s;
  const log = s.log.filter((x) => x.id !== completionId);
  return { ...mapTask({ ...s, log }, c.taskId, (t) => ({ ...t, due: c.prev.due, kmLast: c.prev.kmLast, assign: { ...t.assign, current: c.prev.current } })), log };
}

function removeMember(s: AppState, id: Id): AppState {
  const members = s.members.filter((m) => m.id !== id);
  const tasks = s.tasks.map((t) => {
    if (!t.assign.pool.includes(id) && t.assign.current !== id) return t;
    const pool = t.assign.pool.filter((p) => p !== id);
    const current = t.assign.current === id ? (t.assign.mode === 'libre' ? null : (pool[0] ?? null)) : t.assign.current;
    return { ...t, assign: { ...t.assign, pool, current } };
  });
  // Le journal garde les réalisations passées (l'historique ne ment pas), elles ne sont simplement plus attribuées.
  return { ...s, members, tasks, settings: { ...s.settings, me: s.settings.me === id ? null : s.settings.me } };
}

export function reducer(s: AppState, a: Action): AppState {
  switch (a.type) {
    case 'onboarding/complete':
      return {
        ...s,
        members: a.members,
        tasks: [...s.tasks, ...a.tasks],
        assets: [...s.assets, ...a.assets],
        settings: { ...s.settings, householdName: a.householdName.trim() || 'Notre foyer', me: a.me, onboarded: true },
      };
    case 'member/add':
      return s.members.some((m) => m.id === a.member.id) ? s : { ...s, members: [...s.members, a.member] };
    case 'member/update':
      return { ...s, members: s.members.map((m) => (m.id === a.id ? { ...m, ...a.patch, availability: Math.min(1, Math.max(0.1, a.patch.availability ?? m.availability)) } : m)) };
    case 'member/remove':
      return removeMember(s, a.id);
    case 'task/add':
      return s.tasks.some((t) => t.id === a.task.id) ? s : { ...s, tasks: [...s.tasks, a.task] };
    case 'task/addMany': {
      const ids = new Set(s.tasks.map((t) => t.id));
      return { ...s, tasks: [...s.tasks, ...a.tasks.filter((t) => !ids.has(t.id))] };
    }
    case 'task/update':
      return mapTask(s, a.id, (t) => ({ ...t, ...a.patch, effort: clampEffort(a.patch.effort ?? t.effort) }));
    case 'task/archive':
      return mapTask(s, a.id, (t) => ({ ...t, archived: a.archived }));
    case 'task/delete':
      return { ...s, tasks: s.tasks.filter((t) => t.id !== a.id) };
    case 'task/complete':
      return complete(s, a);
    case 'task/undo':
      return undo(s, a.completionId);
    case 'task/snooze':
      return mapTask(s, a.taskId, (t) => (t.due === null ? t : { ...t, due: addDays(t.due < a.today ? a.today : t.due, Math.max(1, Math.round(a.days))) }));
    case 'task/skip':
      return mapTask(s, a.taskId, (t) => {
        if (t.due === null) return t;
        // On saute l'occurrence sans créditer personne : le tour ne change pas.
        let next = nextOnSchedule(t.recurrence, t.due, t.due);
        while (next !== null && next <= a.today) next = nextOnSchedule(t.recurrence, next, t.due);
        return { ...t, due: t.recurrence.kind === 'once' ? null : next };
      });
    case 'task/assign':
      return mapTask(s, a.taskId, (t) => ({ ...t, assign: { ...t.assign, current: a.memberId, pool: a.memberId && !t.assign.pool.includes(a.memberId) ? [...t.assign.pool, a.memberId] : t.assign.pool } }));
    case 'asset/add':
      return { ...s, assets: [...s.assets, a.asset] };
    case 'asset/update':
      return { ...s, assets: s.assets.map((x) => (x.id === a.id ? { ...x, ...a.patch } : x)) };
    case 'asset/remove':
      return { ...s, assets: s.assets.filter((x) => x.id !== a.id), tasks: s.tasks.map((t) => (t.assetId === a.id ? { ...t, assetId: null } : t)) };
    case 'asset/odometer': {
      if (!(a.km >= 0) || a.km > 2_000_000) return s;
      const km = Math.round(a.km);
      return {
        ...s,
        // Premier relevé : il sert de point de départ aux entretiens kilométriques encore sans référence.
        tasks: s.tasks.map((t) => (t.assetId === a.id && t.kmEvery && t.kmLast === null ? { ...t, kmLast: km } : t)),
        assets: s.assets.map((x) => {
          if (x.id !== a.id) return x;
          const odometer = [...x.odometer.filter((r) => r.date !== a.date), { date: a.date, km }].sort((p, q) => (p.date < q.date ? -1 : 1)).slice(-60);
          return { ...x, odometer };
        }),
      };
    }
    case 'settings/update':
      return { ...s, settings: { ...s.settings, ...a.patch } };
    case 'state/replace':
      return a.state;
  }
}
