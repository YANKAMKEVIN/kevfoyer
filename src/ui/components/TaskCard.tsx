import { useState } from 'preact/hooks';
import type { Member, Task } from '../../domain/types';
import { describe } from '../../domain/recurrence';
import { Avatar } from './Avatar';
import { Effort } from './Effort';
import { IconBrain, IconCheck } from './icons';

interface Props {
  task: Task;
  late?: number;
  /** Personne affichée (prévision de la semaine) ; par défaut la personne en charge. */
  who?: Member | null | undefined;
  members: readonly Member[];
  onOpen: (t: Task) => void;
  onDone?: (t: Task) => void;
  doneBy?: Member | undefined;
}

export function lateLabel(late: number): string {
  if (late <= 0) return '';
  if (late === 1) return 'Depuis hier';
  if (late < 7) return `En retard de ${late} j`;
  const w = Math.round(late / 7);
  return `En retard de ${w} sem.`;
}

/** Carte d'une tâche : pastille de catégorie, titre, rythme, effort, personne et bouton « fait ». */
export function TaskCard({ task, late = 0, who, members, onOpen, onDone, doneBy }: Props) {
  const [leaving, setLeaving] = useState(false);
  const person = who === undefined ? members.find((m) => m.id === task.assign.current) : (who ?? undefined);
  const done = () => {
    if (!onDone || leaving) return;
    setLeaving(true);
    window.setTimeout(() => onDone(task), 420);
  };
  return (
    <li class={`task-card cat-${task.category}${leaving ? ' leaving' : ''}${doneBy ? ' is-done' : ''}${late > 0 ? ' is-late' : ''}`}>
      <button class="task-main" onClick={() => onOpen(task)} aria-label={`${task.title}, détails`}>
        <span class="task-emoji" aria-hidden="true">
          {task.emoji}
        </span>
        <span class="task-text">
          <span class="task-title">{task.title}</span>
          <span class="task-meta">
            {late > 0 ? <b class="late">{lateLabel(late)}</b> : <span>{describe(task.recurrence)}</span>}
            <span aria-hidden="true">·</span>
            <span>{task.minutes} min</span>
            <Effort value={task.effort} />
            {task.mental && (
              <span class="mental-tag" title="Charge mentale">
                <IconBrain />
              </span>
            )}
          </span>
        </span>
        <Avatar member={doneBy ?? person} size="sm" />
      </button>
      {onDone && (
        <button class={`check${leaving ? ' on' : ''}`} onClick={done} aria-label={`Marquer « ${task.title} » comme fait`}>
          <IconCheck />
          {leaving && <span class="burst" aria-hidden="true" />}
        </button>
      )}
      {doneBy && (
        <span class="check on static" aria-hidden="true">
          <IconCheck />
        </span>
      )}
    </li>
  );
}
