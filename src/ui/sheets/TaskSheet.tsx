import type { Task } from '../../domain/types';
import { describe } from '../../domain/recurrence';
import { addDays, relativeDay, shortDate } from '../../domain/dates';
import { effectiveDue, formatKm, kmRemaining } from '../../domain/maintenance';
import { CATEGORY_INFO } from '../../data/templates';
import { useStore } from '../store';
import { useComplete } from '../actions';
import { Sheet } from '../components/Sheet';
import { Avatar } from '../components/Avatar';
import { Effort } from '../components/Effort';
import { IconArchive, IconBrain, IconClock, IconEdit, IconRepeat, IconSkip } from '../components/icons';
import { MODE_LABEL } from './labels';

/** Détail d'une tâche : qui l'a faite, reporter, sauter, confier, modifier. */
export function TaskSheet({ task, onClose, onEdit }: { task: Task; onClose: () => void; onEdit: () => void }) {
  const { state, dispatch, today, toast } = useStore();
  const complete = useComplete();
  const asset = state.assets.find((a) => a.id === task.assetId);
  const due = effectiveDue(task, asset, today);
  const km = kmRemaining(task, asset, today);
  const history = state.log.filter((c) => c.taskId === task.id).slice(-30);
  const last = history[history.length - 1];
  const pool = state.members.filter((m) => task.assign.pool.includes(m.id));
  const counts = new Map<string, number>();
  for (const c of history) counts.set(c.by, (counts.get(c.by) ?? 0) + 1);

  const snooze = (days: number) => {
    dispatch({ type: 'task/snooze', taskId: task.id, days, today });
    toast({ text: `Reporté à ${relativeDay(addDays(task.due && task.due > today ? task.due : today, days), today)}` });
    onClose();
  };

  return (
    <Sheet title={task.title} onClose={onClose}>
      <div class={`task-hero cat-${task.category}`}>
        <span class="task-emoji xl" aria-hidden="true">
          {task.emoji}
        </span>
        <div class="task-facts">
          <span>
            <IconRepeat /> {describe(task.recurrence)}
            {task.anchor === 'apres' && task.recurrence.kind !== 'once' ? ' après réalisation' : ''}
          </span>
          <span>
            <IconClock /> {task.minutes} min · <Effort value={task.effort} /> {task.effort} pt{task.effort > 1 ? 's' : ''}
          </span>
          <span class="muted">
            {CATEGORY_INFO[task.category].emoji} {CATEGORY_INFO[task.category].label}
            {task.mental && (
              <b class="mental-pill">
                <IconBrain /> Charge mentale
              </b>
            )}
          </span>
        </div>
      </div>

      <div class="due-banner">
        {due === null ? (
          <span>Terminée{last ? ` le ${shortDate(last.date)}` : ''}</span>
        ) : (
          <span>
            Prochaine fois : <b>{relativeDay(due, today)}</b>
            {km !== null && <> · ou dans {formatKm(Math.max(0, km))}</>}
          </span>
        )}
        <span class="muted">{MODE_LABEL[task.assign.mode]}</span>
      </div>

      {task.archived ? (
        <button class="btn block ghost" onClick={() => dispatch({ type: 'task/archive', id: task.id, archived: false })}>
          Réactiver cette tâche
        </button>
      ) : (
        <>
          <h3 class="field-label sheet-label">C'est fait ! Par qui ?</h3>
          <div class="who-grid">
            {state.members.map((m) => (
              <button
                key={m.id}
                class={`who${task.assign.current === m.id ? ' current' : ''}`}
                aria-label={`Fait par ${m.name}`}
                onClick={() => {
                  complete(task, m.id);
                  onClose();
                }}
              >
                <Avatar member={m} size="lg" ring={task.assign.current === m.id} />
                <span>{m.name}</span>
              </button>
            ))}
          </div>

          {due !== null && (
            <>
              <h3 class="field-label sheet-label">Pas maintenant</h3>
              <div class="chips wrap">
                <button class="chip text" onClick={() => snooze(1)}>
                  Demain
                </button>
                <button class="chip text" onClick={() => snooze(3)}>
                  Dans 3 jours
                </button>
                <button class="chip text" onClick={() => snooze(7)}>
                  Dans 1 semaine
                </button>
                {task.recurrence.kind !== 'once' && (
                  <button
                    class="chip text"
                    onClick={() => {
                      dispatch({ type: 'task/skip', taskId: task.id, today });
                      toast({ text: 'Occurrence sautée, sans points pour personne.' });
                      onClose();
                    }}
                  >
                    <IconSkip width={16} height={16} /> Sauter cette fois
                  </button>
                )}
              </div>
            </>
          )}

          {task.assign.mode !== 'libre' && (
            <>
              <h3 class="field-label sheet-label">La prochaine fois, c'est pour</h3>
              <div class="chips wrap">
                {(pool.length > 0 ? pool : state.members).map((m) => (
                  <button key={m.id} class="chip" aria-pressed={task.assign.current === m.id} onClick={() => dispatch({ type: 'task/assign', taskId: task.id, memberId: m.id })}>
                    <Avatar member={m} size="sm" />
                    {m.name}
                  </button>
                ))}
              </div>
            </>
          )}
        </>
      )}

      {history.length > 0 && (
        <div class="task-history">
          <h3 class="field-label sheet-label">Historique</h3>
          <p>
            Faite {history.length} fois{last ? `, dernière ${relativeDay(last.date, today)}` : ''}.{' '}
            {[...counts.entries()]
              .sort((a, b) => b[1] - a[1])
              .map(([id, n]) => `${state.members.find((m) => m.id === id)?.name ?? 'Ancien membre'} ×${n}`)
              .join(' · ')}
          </p>
        </div>
      )}
      {task.note && <p class="task-note">{task.note}</p>}

      <div class="sheet-actions">
        <button class="btn ghost" onClick={onEdit}>
          <IconEdit /> Modifier
        </button>
        {!task.archived && (
          <button
            class="btn quiet"
            onClick={() => {
              dispatch({ type: 'task/archive', id: task.id, archived: true });
              toast({ text: `« ${task.title} » mise en pause`, undo: () => dispatch({ type: 'task/archive', id: task.id, archived: false }) });
              onClose();
            }}
          >
            <IconArchive /> Mettre en pause
          </button>
        )}
      </div>
    </Sheet>
  );
}
