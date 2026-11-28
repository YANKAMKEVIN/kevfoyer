import type { AppState, Member, Task } from '../../src/domain/types';
import { emptyState } from '../../src/domain/initial';
import { reducer, type Action } from '../../src/domain/reducer';

export const TODAY = '2026-11-23'; // un lundi
export const T0 = new Date('2026-11-23T10:00:00+01:00').getTime();

export function member(id: string, extra: Partial<Member> = {}): Member {
  return { id, name: id[0]!.toUpperCase() + id.slice(1), color: 0, emoji: '🦊', role: 'adulte', availability: 1, ...extra };
}

export function task(id: string, extra: Partial<Task> = {}): Task {
  return {
    id,
    title: `Tâche ${id}`,
    emoji: '🧽',
    category: 'cuisine',
    effort: 2,
    minutes: 10,
    mental: false,
    recurrence: { kind: 'days', every: 1 },
    anchor: 'calendrier',
    due: TODAY,
    assign: { mode: 'rotation', pool: ['kev', 'awa'], current: 'kev' },
    note: '',
    createdAt: T0,
    createdBy: null,
    archived: false,
    assetId: null,
    kmEvery: null,
    kmLast: null,
    ...extra,
  };
}

export function household(tasks: Task[] = [task('t1')]): AppState {
  return { ...emptyState(), members: [member('kev'), member('awa', { color: 1 })], tasks, settings: { ...emptyState().settings, onboarded: true } };
}

export function run(state: AppState, ...actions: Action[]): AppState {
  return actions.reduce(reducer, state);
}

let seq = 0;
export function done(taskId: string, by: string, today = TODAY): Action {
  return { type: 'task/complete', taskId, by, completionId: `c${++seq}`, at: T0 + seq, today };
}
