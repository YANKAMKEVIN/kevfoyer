import { useState } from 'preact/hooks';
import type { Member } from '../../domain/types';
import { useStore } from '../store';
import type { ScreenProps } from '../App';
import { Avatar } from '../components/Avatar';
import { IconChevron, IconPlus } from '../components/icons';
import { MemberSheet } from '../sheets/MemberSheet';
import { TasksSection } from './household/TasksSection';
import { SettingsSection } from './household/SettingsSection';
import { SyncSection } from './household/SyncSection';

const ROLE_LABEL = { adulte: 'Adulte', ado: 'Ado', enfant: 'Enfant' } as const;

/** Le foyer : membres, partage en direct, tâches, préférences et sauvegarde. */
export function HouseholdScreen({ onOpenTask, onEditTask }: ScreenProps) {
  const { state } = useStore();
  const [editing, setEditing] = useState<Member | null | 'new'>(null);

  return (
    <>
      <header class="screen-head">
        <div>
          <p class="kicker">Foyer</p>
          <h1>{state.settings.householdName}</h1>
        </div>
      </header>

      <section aria-labelledby="h-membres">
        <h2 class="section-title" id="h-membres">
          Les membres <small>{state.members.length}</small>
        </h2>
        <ul class="list card flush">
          {state.members.map((m) => (
            <li key={m.id}>
              <button class="list-row" onClick={() => setEditing(m)}>
                <Avatar member={m} size="lg" />
                <span class="task-text">
                  <span class="task-title">
                    {m.name}
                    {state.settings.me === m.id && <span class="me-tag">moi</span>}
                  </span>
                  <span class="task-meta">
                    {ROLE_LABEL[m.role]} · disponible à {Math.round(m.availability * 100)} %
                  </span>
                </span>
                <IconChevron class="chev" />
              </button>
            </li>
          ))}
          <li>
            <button class="list-row add-row" onClick={() => setEditing('new')}>
              <span class="avatar lg ghost">
                <IconPlus width={22} height={22} />
              </span>
              <span class="task-title">Ajouter un membre</span>
            </button>
          </li>
        </ul>
      </section>

      <SyncSection />
      <TasksSection onOpenTask={onOpenTask} onEditTask={onEditTask} />
      <SettingsSection />

      {editing && <MemberSheet member={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
    </>
  );
}
