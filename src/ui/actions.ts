import { useCallback } from 'preact/hooks';
import type { Id, Task } from '../domain/types';
import { newId } from '../domain/id';
import { useStore } from './store';

const CHEERS = ['Merci', 'Bravo', 'Top', 'Chapeau', 'Génial'];

/** Personne créditée par défaut : la personne en charge, sinon l'utilisateur de l'appareil, sinon le premier membre. */
export function defaultDoer(task: Task, me: Id | null, members: readonly { id: Id }[]): Id | null {
  return task.assign.current ?? me ?? members[0]?.id ?? null;
}

/** Cocher une tâche : réalisation + toast de remerciement avec annulation. */
export function useComplete() {
  const { state, dispatch, today, toast } = useStore();
  return useCallback(
    (task: Task, by?: Id) => {
      const who = by ?? defaultDoer(task, state.settings.me, state.members);
      if (!who) return;
      const completionId = newId();
      dispatch({ type: 'task/complete', taskId: task.id, by: who, completionId, at: Date.now(), today });
      const name = state.members.find((m) => m.id === who)?.name ?? '';
      const cheer = CHEERS[(task.title.length + state.log.length) % CHEERS.length];
      toast({ text: `${cheer} ${name} ! +${task.effort} pt${task.effort > 1 ? 's' : ''}`, tone: 'bravo', undo: () => dispatch({ type: 'task/undo', completionId }) });
    },
    [state.settings.me, state.members, state.log.length, dispatch, today, toast],
  );
}
