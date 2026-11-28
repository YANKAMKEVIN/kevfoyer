import { useEffect, useState } from 'preact/hooks';
import type { Task } from '../domain/types';
import { dueBy } from '../domain/tasks';
import { useStore } from './store';
import { useRoute, type Route } from './router';
import { Toasts } from './components/Toasts';
import { IconHome, IconScale, IconSun, IconWeek, IconWrench } from './components/icons';
import { TodayScreen } from './screens/TodayScreen';
import { WeekScreen } from './screens/WeekScreen';
import { BalanceScreen } from './screens/BalanceScreen';
import { CareScreen } from './screens/CareScreen';
import { HouseholdScreen } from './screens/HouseholdScreen';
import { Onboarding } from './screens/Onboarding';
import { TaskSheet } from './sheets/TaskSheet';
import { TaskEditor } from './sheets/TaskEditor';

const TABS: { route: Route; label: string; Icon: typeof IconSun }[] = [
  { route: 'aujourdhui', label: "Aujourd'hui", Icon: IconSun },
  { route: 'semaine', label: 'Semaine', Icon: IconWeek },
  { route: 'equilibre', label: 'Équilibre', Icon: IconScale },
  { route: 'entretien', label: 'Entretien', Icon: IconWrench },
  { route: 'foyer', label: 'Foyer', Icon: IconHome },
];

/** Feuilles ouvertes depuis n'importe quel écran. */
export type Open = { kind: 'task'; task: Task } | { kind: 'edit'; task: Task | null; preset?: Partial<Task> } | null;

export function App() {
  const { state, today } = useStore();
  const route = useRoute();
  const [open, setOpen] = useState<Open>(null);

  useEffect(() => {
    const t = state.settings.theme;
    if (t === 'auto') document.documentElement.removeAttribute('data-theme');
    else document.documentElement.setAttribute('data-theme', t);
  }, [state.settings.theme]);

  if (!state.settings.onboarded) return <Onboarding />;

  const dueCount = dueBy(state.tasks, state.assets, today).length;
  const props = { onOpenTask: (task: Task) => setOpen({ kind: 'task', task }), onEditTask: (task: Task | null, preset?: Partial<Task>) => setOpen({ kind: 'edit', task, ...(preset ? { preset } : {}) }) };
  // La tâche ouverte est relue dans l'état pour refléter les changements en direct.
  const live = open?.kind === 'task' ? state.tasks.find((t) => t.id === open.task.id) : undefined;

  return (
    <>
      <main class="app" id="contenu">
        {route === 'aujourdhui' && <TodayScreen {...props} />}
        {route === 'semaine' && <WeekScreen {...props} />}
        {route === 'equilibre' && <BalanceScreen />}
        {route === 'entretien' && <CareScreen {...props} />}
        {route === 'foyer' && <HouseholdScreen {...props} />}
      </main>
      <nav class="nav" aria-label="Navigation principale">
        {TABS.map(({ route: r, label, Icon }) => (
          <a key={r} href={`#${r}`} aria-current={route === r ? 'page' : undefined}>
            <Icon />
            {label}
            {r === 'aujourdhui' && dueCount > 0 && route !== r && <span class="badge">{dueCount}</span>}
          </a>
        ))}
      </nav>
      {open?.kind === 'task' && live && <TaskSheet task={live} onClose={() => setOpen(null)} onEdit={() => setOpen({ kind: 'edit', task: live })} />}
      {open?.kind === 'edit' && <TaskEditor task={open.task} preset={open.preset} onClose={() => setOpen(null)} />}
      <Toasts />
    </>
  );
}

export interface ScreenProps {
  onOpenTask: (t: Task) => void;
  onEditTask: (t: Task | null, preset?: Partial<Task>) => void;
}
