import { useState } from 'preact/hooks';
import type { Category, Task } from '../../domain/types';
import { CATEGORIES } from '../../domain/types';
import { firstDue } from '../../domain/recurrence';
import { weekday } from '../../domain/dates';
import { newId } from '../../domain/id';
import { estimateKm } from '../../domain/maintenance';
import { CATEGORY_INFO } from '../../data/templates';
import { useStore } from '../store';
import { Sheet } from '../components/Sheet';
import { IconBrain, IconSparkle, IconTrash } from '../components/icons';
import { RecurrenceField } from './RecurrenceField';
import { AssignField } from './AssignField';
import { TemplatePicker } from './TemplatePicker';

function blank(members: readonly { id: string }[], me: string | null, today: string, preset: Partial<Task> = {}): Task {
  const pool = members.map((m) => m.id);
  return {
    id: newId(),
    title: '',
    emoji: '✨',
    category: 'rangement',
    effort: 2,
    minutes: 15,
    mental: false,
    recurrence: { kind: 'weeks', every: 1, weekdays: [weekday(today)] },
    anchor: 'calendrier',
    due: today,
    assign: { mode: 'rotation', pool, current: me ?? pool[0] ?? null },
    note: '',
    createdAt: Date.now(),
    createdBy: me,
    archived: false,
    assetId: null,
    kmEvery: null,
    kmLast: null,
    ...preset,
  };
}

/** Création / modification d'une tâche. */
export function TaskEditor({ task, preset, onClose }: { task: Task | null; preset?: Partial<Task> | undefined; onClose: () => void }) {
  const { state, dispatch, today, toast } = useStore();
  const [draft, setDraft] = useState<Task>(() => task ?? blank(state.members, state.settings.me, today, preset));
  const [library, setLibrary] = useState(false);
  const set = (patch: Partial<Task>) => setDraft((d) => ({ ...d, ...patch }));
  const asset = state.assets.find((a) => a.id === draft.assetId);
  const isNew = task === null;

  const save = () => {
    const title = draft.title.trim();
    if (!title) return;
    if (isNew) {
      const due = draft.recurrence.kind === 'once' ? today : firstDue(draft.recurrence, today);
      const kmLast = draft.kmEvery && asset ? (estimateKm(asset, today) ?? null) : null;
      dispatch({ type: 'task/add', task: { ...draft, title, due, kmLast } });
      toast({ text: `« ${title} » ajoutée` });
    } else {
      // Rythme modifié : la prochaine échéance est recalculée depuis aujourd'hui.
      const rhythmChanged = JSON.stringify(draft.recurrence) !== JSON.stringify(task.recurrence);
      const { id: _id, ...patch } = { ...draft, title, ...(rhythmChanged ? { due: firstDue(draft.recurrence, today) } : {}) };
      dispatch({ type: 'task/update', id: task.id, patch });
    }
    onClose();
  };

  if (library) return <TemplatePicker onClose={() => setLibrary(false)} onDone={onClose} />;

  return (
    <Sheet title={isNew ? 'Nouvelle tâche' : 'Modifier la tâche'} onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        {isNew && (
          <button type="button" class="library-cta" onClick={() => setLibrary(true)}>
            <IconSparkle />
            <span>
              <b>Choisir dans la bibliothèque</b>
              <small>Une cinquantaine de tâches prêtes, réglées pour vous</small>
            </span>
          </button>
        )}
        <div class="title-row">
          <label class="emoji-field">
            <span class="sr-only">Emoji</span>
            <input value={draft.emoji} maxLength={4} onInput={(e) => set({ emoji: (e.target as HTMLInputElement).value || '✨' })} />
          </label>
          <label class="field grow">
            <span class="sr-only">Nom de la tâche</span>
            <input value={draft.title} placeholder="Ex. Nettoyer les vitres" maxLength={80} required onInput={(e) => set({ title: (e.target as HTMLInputElement).value })} aria-label="Nom de la tâche" />
          </label>
        </div>

        <label class="field">
          <span>Catégorie</span>
          <select value={draft.category} onChange={(e) => set({ category: (e.target as HTMLSelectElement).value as Category })}>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {CATEGORY_INFO[c].emoji} {CATEGORY_INFO[c].label}
              </option>
            ))}
          </select>
        </label>

        <RecurrenceField value={draft.recurrence} anchor={draft.anchor} weekdayToday={weekday(today)} onChange={(recurrence) => set({ recurrence })} onAnchor={(anchor) => set({ anchor })} />

        <div class="field">
          <span class="field-label">Effort (points gagnés)</span>
          <div class="effort-pick" role="radiogroup" aria-label="Effort">
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} type="button" role="radio" aria-checked={draft.effort === n} class={draft.effort === n ? 'on' : ''} onClick={() => set({ effort: n })}>
                {n}
                <small>{['Vite fait', 'Facile', 'Moyen', 'Costaud', 'Corvée'][n - 1]}</small>
              </button>
            ))}
          </div>
        </div>

        <label class="field">
          <span>Durée estimée (minutes)</span>
          <input type="number" inputMode="numeric" min={0} max={600} value={draft.minutes} onInput={(e) => set({ minutes: Math.max(0, Number((e.target as HTMLInputElement).value) || 0) })} />
        </label>

        <label class="toggle">
          <span>
            <IconBrain class="inline-icon" /> Charge mentale
            <small>Anticiper, prévoir, prendre rendez-vous : ce travail invisible compte aussi.</small>
          </span>
          <input type="checkbox" checked={draft.mental} onChange={(e) => set({ mental: (e.target as HTMLInputElement).checked })} />
        </label>

        {state.members.length > 0 && <AssignField value={draft.assign} members={state.members} onChange={(assign) => set({ assign })} />}

        {state.assets.length > 0 && (
          <div class="row">
            <label class="field">
              <span>Entretien de</span>
              <select value={draft.assetId ?? ''} onChange={(e) => set({ assetId: (e.target as HTMLSelectElement).value || null })}>
                <option value="">—</option>
                {state.assets.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.emoji} {a.name}
                  </option>
                ))}
              </select>
            </label>
            {asset?.kind === 'voiture' && (
              <label class="field">
                <span>Ou tous les (km)</span>
                <input type="number" inputMode="numeric" min={0} step={500} value={draft.kmEvery ?? ''} placeholder="—" onInput={(e) => set({ kmEvery: Number((e.target as HTMLInputElement).value) || null })} />
              </label>
            )}
          </div>
        )}

        <label class="field">
          <span>Note</span>
          <textarea rows={2} value={draft.note} maxLength={500} placeholder="Produit à utiliser, astuce…" onInput={(e) => set({ note: (e.target as HTMLTextAreaElement).value })} />
        </label>

        <div class="sheet-actions">
          {!isNew && (
            <button
              type="button"
              class="btn danger"
              onClick={() => {
                dispatch({ type: 'task/delete', id: task.id });
                toast({ text: `« ${task.title} » supprimée`, undo: () => dispatch({ type: 'task/add', task }) });
                onClose();
              }}
            >
              <IconTrash /> Supprimer
            </button>
          )}
          <button type="submit" class="btn" disabled={!draft.title.trim()}>
            {isNew ? 'Ajouter' : 'Enregistrer'}
          </button>
        </div>
      </form>
    </Sheet>
  );
}
