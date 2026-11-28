import { useMemo, useState } from 'preact/hooks';
import { PACK_INFO, PACKS, TEMPLATES, type TaskTemplate } from '../../data/templates';
import { fromTemplate } from '../../domain/tasks';
import { newId } from '../../domain/id';
import { describe } from '../../domain/recurrence';
import { estimateKm } from '../../domain/maintenance';
import { normalize } from '../../domain/text';
import { useStore } from '../store';
import { Sheet } from '../components/Sheet';
import { IconCheck, IconSearch } from '../components/icons';

/** Bibliothèque : cocher des tâches toutes prêtes et les ajouter d'un coup. */
export function TemplatePicker({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const { state, dispatch, today, toast } = useStore();
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [q, setQ] = useState('');
  const existing = useMemo(() => new Set(state.tasks.map((t) => normalize(t.title))), [state.tasks]);
  const query = normalize(q);
  const visible = TEMPLATES.filter((t) => !query || normalize(t.title).includes(query));

  const toggle = (key: string) =>
    setPicked((p) => {
      const n = new Set(p);
      if (n.has(key)) n.delete(key);
      else n.add(key);
      return n;
    });

  const add = () => {
    const chosen = TEMPLATES.filter((t) => picked.has(t.key));
    const tasks = chosen.map((tpl: TaskTemplate) => {
      const asset = tpl.category === 'voiture' || tpl.category === 'maison' ? state.assets.find((a) => a.kind === tpl.category) : undefined;
      return fromTemplate(tpl, state.members, { id: newId(), today, at: Date.now(), by: state.settings.me, assetId: asset?.id ?? null, odometer: asset ? estimateKm(asset, today) : null });
    });
    dispatch({ type: 'task/addMany', tasks });
    toast({ text: `${tasks.length} tâche${tasks.length > 1 ? 's' : ''} ajoutée${tasks.length > 1 ? 's' : ''}` });
    onDone();
  };

  return (
    <Sheet title="Bibliothèque" onClose={onClose}>
      <label class="search">
        <IconSearch />
        <input type="search" placeholder="Chercher une tâche" value={q} onInput={(e) => setQ((e.target as HTMLInputElement).value)} aria-label="Chercher une tâche" />
      </label>
      {PACKS.map((pack) => {
        const items = visible.filter((t) => t.pack === pack);
        if (items.length === 0) return null;
        return (
          <section key={pack} class="tpl-group">
            <h3 class="tpl-head">
              {PACK_INFO[pack].emoji} {PACK_INFO[pack].label}
            </h3>
            <ul class="tpl-list">
              {items.map((t) => {
                const on = picked.has(t.key);
                const has = existing.has(normalize(t.title));
                return (
                  <li key={t.key}>
                    <button class={`tpl cat-${t.category}${on ? ' on' : ''}`} aria-pressed={on} onClick={() => toggle(t.key)}>
                      <span class="task-emoji" aria-hidden="true">
                        {t.emoji}
                      </span>
                      <span class="task-text">
                        <span class="task-title">{t.title}</span>
                        <span class="task-meta">
                          {describe(t.recurrence)}
                          {t.kmEvery ? ` ou ${t.kmEvery / 1000} 000 km` : ''} · {t.minutes} min{has ? ' · déjà là' : ''}
                        </span>
                      </span>
                      <span class="tick" aria-hidden="true">
                        {on && <IconCheck />}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
      <div class="sticky-actions">
        <button class="btn block" disabled={picked.size === 0} onClick={add}>
          {picked.size === 0 ? 'Cochez des tâches' : `Ajouter ${picked.size} tâche${picked.size > 1 ? 's' : ''}`}
        </button>
      </div>
    </Sheet>
  );
}
