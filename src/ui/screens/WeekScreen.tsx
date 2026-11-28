import { useMemo, useState } from 'preact/hooks';
import { addDays, fromISO, longDate, mondayOf, shortDate, weekday, weekdayShort } from '../../domain/dates';
import { agenda, forecast } from '../../domain/agenda';
import { useStore } from '../store';
import type { ScreenProps } from '../App';
import { TaskCard } from '../components/TaskCard';
import { Avatar } from '../components/Avatar';
import { IconChevron } from '../components/icons';

/** La semaine : jour par jour, et la charge prévue de chacun. */
export function WeekScreen({ onOpenTask }: ScreenProps) {
  const { state, today } = useStore();
  const [offset, setOffset] = useState(0);
  const monday = addDays(mondayOf(today), 7 * offset);
  const [selected, setSelected] = useState(today);
  const day = selected >= monday && selected <= addDays(monday, 6) ? selected : offset === 0 ? today : monday;
  const plan = useMemo(() => agenda(state.tasks, state.assets, monday, 7, today, state), [state, monday, today]);
  const fc = forecast(plan.values());
  const maxPts = Math.max(1, ...state.members.map((m) => fc.byMember.get(m.id) ?? 0));
  const slots = plan.get(day) ?? [];
  const isPast = (d: string) => d < today;

  return (
    <>
      <header class="screen-head">
        <div>
          <p class="kicker">{offset === 0 ? 'Cette semaine' : offset === 1 ? 'La semaine prochaine' : `Dans ${offset} semaines`}</p>
          <h1>
            {fromISO(monday).getDate()} – {shortDate(addDays(monday, 6))}
          </h1>
        </div>
        <div class="row tight">
          <button class="icon-btn" disabled={offset === 0} onClick={() => setOffset((o) => o - 1)} aria-label="Semaine précédente">
            <IconChevron style={{ transform: 'rotate(180deg)' }} />
          </button>
          <button class="icon-btn" disabled={offset >= 4} onClick={() => setOffset((o) => o + 1)} aria-label="Semaine suivante">
            <IconChevron />
          </button>
        </div>
      </header>

      <div class="day-strip" role="tablist" aria-label="Jours de la semaine">
        {[...plan.entries()].map(([d, list]) => {
          const pts = list.reduce((n, s) => n + s.task.effort, 0);
          return (
            <button key={d} role="tab" aria-selected={d === day} class={`day${d === day ? ' on' : ''}${d === today ? ' today' : ''}${isPast(d) ? ' past' : ''}`} onClick={() => setSelected(d)}>
              <span class="dow">{weekdayShort(weekday(d)).replace('.', '')}</span>
              <span class="num">{fromISO(d).getDate()}</span>
              <span class="load" aria-label={`${list.length} tâches`}>
                <i style={{ height: `${Math.min(100, pts * 5)}%` }} />
              </span>
            </button>
          );
        })}
      </div>

      <section class="card forecast" aria-labelledby="h-prevu">
        <h2 class="section-title tight" id="h-prevu">
          Charge prévue <small>en points</small>
        </h2>
        <ul>
          {state.members.map((m) => {
            const pts = fc.byMember.get(m.id) ?? 0;
            return (
              <li key={m.id} class={`fc-row c${m.color}`}>
                <Avatar member={m} size="sm" />
                <span class="fc-name">{m.name}</span>
                <span class="fc-bar">
                  <i style={{ width: `${(pts / maxPts) * 100}%` }} />
                </span>
                <b>{pts}</b>
              </li>
            );
          })}
        </ul>
        {fc.open > 0 && <p class="muted small">+ {fc.open} points encore à répartir (tâches « qui veut »).</p>}
      </section>

      <section aria-labelledby="h-jour">
        <h2 class="section-title" id="h-jour">
          {day === today ? "Aujourd'hui" : longDate(day).replace(/^./, (c) => c.toUpperCase())}
          <small>
            {slots.length} tâche{slots.length > 1 ? 's' : ''} · {slots.reduce((n, s) => n + s.task.minutes, 0)} min
          </small>
        </h2>
        {slots.length === 0 ? (
          <div class="empty small">
            <h3>Jour de repos</h3>
            <p>Aucune tâche prévue ce jour-là.</p>
          </div>
        ) : (
          <ul class="task-list">
            {slots.map((s) => (
              <TaskCard key={`${s.task.id}-${s.rank}`} task={s.task} members={state.members} who={s.who ? state.members.find((m) => m.id === s.who) : null} onOpen={onOpenTask} />
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
