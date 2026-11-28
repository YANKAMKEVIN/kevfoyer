import { useState } from 'preact/hooks';
import type { Task } from '../../../domain/types';
import { CATEGORIES } from '../../../domain/types';
import { describe } from '../../../domain/recurrence';
import { normalize } from '../../../domain/text';
import { CATEGORY_INFO } from '../../../data/templates';
import { useStore } from '../../store';
import { Avatar } from '../../components/Avatar';
import { IconPlus, IconSearch } from '../../components/icons';

/** Toutes les tâches du foyer, par catégorie, avec recherche ; les tâches en pause à part. */
export function TasksSection({ onOpenTask, onEditTask }: { onOpenTask: (t: Task) => void; onEditTask: (t: Task | null) => void }) {
  const { state } = useStore();
  const [q, setQ] = useState('');
  const query = normalize(q);
  const active = state.tasks.filter((t) => !t.archived && (!query || normalize(t.title).includes(query)));
  const paused = state.tasks.filter((t) => t.archived);
  const weekly = active.reduce((n, t) => {
    const r = t.recurrence;
    const perWeek = r.kind === 'days' ? 7 / r.every : r.kind === 'weeks' ? r.weekdays.length / r.every : r.kind === 'months' ? 7 / (30.44 * r.every) : 0;
    return n + perWeek * t.minutes;
  }, 0);

  const row = (t: Task) => (
    <li key={t.id}>
      <button class={`list-row cat-${t.category}`} onClick={() => onOpenTask(t)}>
        <span class="task-emoji sm" aria-hidden="true">
          {t.emoji}
        </span>
        <span class="task-text">
          <span class="task-title">{t.title}</span>
          <span class="task-meta">{describe(t.recurrence)}</span>
        </span>
        <Avatar member={state.members.find((m) => m.id === t.assign.current)} size="sm" />
      </button>
    </li>
  );

  return (
    <section aria-labelledby="h-taches">
      <h2 class="section-title" id="h-taches">
        Les tâches <small>{state.tasks.length - paused.length} actives · ≈ {Math.round(weekly / 60)} h/semaine</small>
      </h2>
      <div class="row tight">
        <label class="search grow">
          <IconSearch />
          <input type="search" placeholder="Chercher" value={q} onInput={(e) => setQ((e.target as HTMLInputElement).value)} aria-label="Chercher une tâche du foyer" />
        </label>
        <button class="btn" onClick={() => onEditTask(null)} aria-label="Ajouter une tâche">
          <IconPlus />
        </button>
      </div>
      {CATEGORIES.map((c) => {
        const items = active.filter((t) => t.category === c);
        if (items.length === 0) return null;
        return (
          <div key={c} class="cat-group">
            <h3 class="tpl-head">
              {CATEGORY_INFO[c].emoji} {CATEGORY_INFO[c].label} <small>{items.length}</small>
            </h3>
            <ul class="list card flush">{items.map(row)}</ul>
          </div>
        );
      })}
      {paused.length > 0 && (
        <div class="cat-group">
          <h3 class="tpl-head">⏸️ En pause</h3>
          <ul class="list card flush paused">{paused.map(row)}</ul>
        </div>
      )}
    </section>
  );
}
