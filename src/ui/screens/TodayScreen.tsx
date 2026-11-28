import { useMemo, useState } from 'preact/hooks';
import type { Id } from '../../domain/types';
import { addDays, longDate, relativeDay } from '../../domain/dates';
import { dueBy } from '../../domain/tasks';
import { effectiveDue } from '../../domain/maintenance';
import { useStore } from '../store';
import { useComplete } from '../actions';
import type { ScreenProps } from '../App';
import { TaskCard } from '../components/TaskCard';
import { Ring } from '../components/Ring';
import { Avatar } from '../components/Avatar';
import { HouseArt } from '../components/Illustration';
import { IconPlus } from '../components/icons';

function greeting(): string {
  const h = new Date().getHours();
  return h < 5 ? 'Bonne nuit' : h < 12 ? 'Bonjour' : h < 18 ? 'Bel après-midi' : 'Bonsoir';
}

/** Écran principal : ce qu'il y a à faire aujourd'hui, pour tout le foyer ou une personne. */
export function TodayScreen({ onOpenTask, onEditTask }: ScreenProps) {
  const { state, dispatch, today } = useStore();
  const complete = useComplete();
  const [who, setWho] = useState<Id | 'tous'>('tous');
  const { members, settings } = state;
  // « Qui veut » (personne en charge) apparaît pour tout le monde.
  const filter = (current: Id | null) => who === 'tous' || current === who || current === null;

  const due = useMemo(() => dueBy(state.tasks, state.assets, today), [state.tasks, state.assets, today]);
  const mine = due.filter((d) => filter(d.task.assign.current));
  const late = mine.filter((d) => d.late > 0);
  const now = mine.filter((d) => d.late <= 0);
  const doneToday = state.log.filter((c) => c.date === today && (who === 'tous' || c.by === who));
  const minutes = mine.reduce((n, d) => n + d.task.minutes, 0);

  const soon = useMemo(() => {
    const limit = addDays(today, 3);
    const byId = new Map(state.assets.map((a) => [a.id, a]));
    return state.tasks
      .filter((t) => !t.archived)
      .map((t) => ({ task: t, due: effectiveDue(t, t.assetId ? byId.get(t.assetId) : undefined, today) }))
      .filter((x): x is { task: typeof x.task; due: string } => x.due !== null && x.due > today && x.due <= limit)
      .filter((x) => filter(x.task.assign.current))
      .sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : b.task.effort - a.task.effort))
      .slice(0, 6);
  }, [state.tasks, state.assets, today, who]);

  const meMember = members.find((m) => m.id === settings.me);
  const total = doneToday.length + mine.length;

  return (
    <>
      <header class="screen-head today-head">
        <div>
          <p class="kicker">{settings.householdName}</p>
          <h1>{longDate(today).replace(/^./, (c) => c.toUpperCase())}</h1>
          <p class="lede">
            {greeting()}
            {meMember ? ` ${meMember.name}` : ''} ·{' '}
            {mine.length === 0 ? 'rien en attente' : `${mine.length} tâche${mine.length > 1 ? 's' : ''}, ~${minutes} min`}
          </p>
        </div>
        <Ring done={doneToday.length} total={total} />
      </header>

      {members.length > 1 && (
        <div class="chips" role="toolbar" aria-label="Afficher les tâches de">
          <button class="chip text" aria-pressed={who === 'tous'} onClick={() => setWho('tous')}>
            Tout le foyer
          </button>
          {members.map((m) => (
            <button key={m.id} class="chip" aria-pressed={who === m.id} onClick={() => setWho(m.id)}>
              <Avatar member={m} size="sm" />
              {m.name}
            </button>
          ))}
        </div>
      )}

      {late.length > 0 && (
        <section aria-labelledby="h-retard">
          <h2 class="section-title late" id="h-retard">
            En retard <small>{late.length}</small>
          </h2>
          <ul class="task-list">
            {late.map((d) => (
              <TaskCard key={d.task.id} task={d.task} late={d.late} members={members} onOpen={onOpenTask} onDone={(t) => complete(t)} />
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="h-jour">
        <h2 class="section-title" id="h-jour">
          Aujourd'hui <small>{now.length > 0 ? `${now.length} à faire` : ''}</small>
        </h2>
        {now.length > 0 ? (
          <ul class="task-list">
            {now.map((d) => (
              <TaskCard key={d.task.id} task={d.task} members={members} onOpen={onOpenTask} onDone={(t) => complete(t)} />
            ))}
          </ul>
        ) : (
          <div class="empty">
            <HouseArt mood={doneToday.length > 0 ? 'fete' : 'calme'} />
            <h3>{doneToday.length > 0 ? 'Tout est fait, bravo !' : 'Journée tranquille'}</h3>
            <p>{doneToday.length > 0 ? 'La maison vous dit merci. Profitez du reste de la journée.' : "Rien de prévu aujourd'hui. Les prochaines tâches arrivent ci-dessous."}</p>
          </div>
        )}
      </section>

      {doneToday.length > 0 && (
        <section aria-labelledby="h-fait">
          <h2 class="section-title" id="h-fait">
            Fait aujourd'hui <small>{doneToday.reduce((n, c) => n + c.points, 0)} pts</small>
          </h2>
          <ul class="task-list">
            {[...doneToday].reverse().map((c) => {
              const task = state.tasks.find((t) => t.id === c.taskId);
              if (!task) return null;
              return (
                <li key={c.id} class="done-row">
                  <TaskCard task={task} members={members} onOpen={onOpenTask} doneBy={members.find((m) => m.id === c.by)} />
                  <button class="undo-link" onClick={() => dispatch({ type: 'task/undo', completionId: c.id })} aria-label={`Annuler « ${task.title} »`}>
                    Annuler
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {soon.length > 0 && (
        <section aria-labelledby="h-bientot">
          <h2 class="section-title" id="h-bientot">
            Bientôt
          </h2>
          <ul class="soon-list">
            {soon.map(({ task, due: d }) => (
              <li key={task.id}>
                <button onClick={() => onOpenTask(task)}>
                  <span class="soon-day">{relativeDay(d, today)}</span>
                  <span class="soon-emoji" aria-hidden="true">
                    {task.emoji}
                  </span>
                  <span class="soon-title">{task.title}</span>
                  <Avatar member={members.find((m) => m.id === task.assign.current)} size="sm" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <button class="fab fab-fixed" onClick={() => onEditTask(null)} aria-label="Nouvelle tâche">
        <IconPlus />
      </button>
    </>
  );
}
