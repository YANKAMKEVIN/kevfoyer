import type { Assignment, AssignMode, Member } from '../../domain/types';
import { ASSIGN_MODES } from '../../domain/types';
import { Avatar } from '../components/Avatar';
import { MODE_HINT, MODE_LABEL } from './labels';

/** Répartition : mode, membres qui participent, et personne en charge. */
export function AssignField({ value, members, onChange }: { value: Assignment; members: readonly Member[]; onChange: (a: Assignment) => void }) {
  const setMode = (mode: AssignMode) => {
    const pool = value.pool.length > 0 ? value.pool : members.map((m) => m.id);
    onChange({ mode, pool, current: mode === 'libre' ? null : (value.current ?? pool[0] ?? null) });
  };
  const togglePool = (id: string) => {
    const on = value.pool.includes(id);
    const pool = on ? value.pool.filter((p) => p !== id) : [...value.pool, id];
    if (pool.length === 0) return;
    const current = value.mode === 'libre' ? null : value.current && pool.includes(value.current) ? value.current : (pool[0] ?? null);
    onChange({ ...value, pool, current });
  };
  return (
    <fieldset class="field fieldset">
      <legend class="field-label">Répartition</legend>
      <div class="mode-grid" role="radiogroup" aria-label="Mode de répartition">
        {ASSIGN_MODES.map((m) => (
          <button key={m} type="button" role="radio" aria-checked={value.mode === m} class={`mode${value.mode === m ? ' on' : ''}`} onClick={() => setMode(m)}>
            <b>{MODE_LABEL[m]}</b>
            <small>{MODE_HINT[m]}</small>
          </button>
        ))}
      </div>
      {value.mode !== 'fixe' ? (
        <>
          <span class="field-label">Qui participe ?</span>
          <div class="chips wrap">
            {members.map((m) => (
              <button key={m.id} type="button" class="chip" aria-pressed={value.pool.includes(m.id)} onClick={() => togglePool(m.id)}>
                <Avatar member={m} size="sm" />
                {m.name}
              </button>
            ))}
          </div>
        </>
      ) : null}
      {value.mode !== 'libre' && (
        <>
          <span class="field-label">{value.mode === 'fixe' ? 'Confiée à' : 'Prochaine fois'}</span>
          <div class="chips wrap">
            {(value.mode === 'fixe' ? members : members.filter((m) => value.pool.includes(m.id))).map((m) => (
              <button key={m.id} type="button" class="chip" aria-pressed={value.current === m.id} onClick={() => onChange({ ...value, current: m.id, pool: value.pool.includes(m.id) ? value.pool : [...value.pool, m.id] })}>
                <Avatar member={m} size="sm" />
                {m.name}
              </button>
            ))}
          </div>
        </>
      )}
    </fieldset>
  );
}
