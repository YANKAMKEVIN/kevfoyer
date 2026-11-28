import type { Anchor, Recurrence } from '../../domain/types';
import { describe } from '../../domain/recurrence';
import { Segmented } from '../components/Segmented';

const KINDS = [
  { value: 'days', label: 'Jours' },
  { value: 'weeks', label: 'Semaine' },
  { value: 'months', label: 'Mois' },
  { value: 'once', label: 'Une fois' },
] as const;

const DAY_LETTERS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
const DAY_NAMES = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];

function switchKind(kind: Recurrence['kind'], today: number): Recurrence {
  switch (kind) {
    case 'days':
      return { kind, every: 7 };
    case 'weeks':
      return { kind, every: 1, weekdays: [today] };
    case 'months':
      return { kind, every: 1, day: 1 };
    case 'once':
      return { kind };
  }
}

/** Éditeur de rythme : tous les n jours, certains jours de la semaine, tous les n mois, ou une fois. */
export function RecurrenceField({ value, anchor, onChange, onAnchor, weekdayToday }: { value: Recurrence; anchor: Anchor; onChange: (r: Recurrence) => void; onAnchor: (a: Anchor) => void; weekdayToday: number }) {
  return (
    <fieldset class="field fieldset">
      <legend class="field-label">Rythme</legend>
      <Segmented label="Type de rythme" value={value.kind} options={KINDS} onChange={(k) => onChange(switchKind(k, weekdayToday))} />
      <div class="rec-body">
        {value.kind === 'days' && (
          <label class="inline-field">
            Tous les
            <input class="input num" type="number" inputMode="numeric" min={1} max={365} value={value.every} onInput={(e) => onChange({ ...value, every: Math.max(1, Number((e.target as HTMLInputElement).value) || 1) })} aria-label="Nombre de jours" />
            jour{value.every > 1 ? 's' : ''}
          </label>
        )}
        {value.kind === 'weeks' && (
          <>
            <div class="weekdays" role="group" aria-label="Jours de la semaine">
              {DAY_LETTERS.map((l, i) => {
                const on = value.weekdays.includes(i);
                return (
                  <button
                    key={i}
                    type="button"
                    class={on ? 'on' : ''}
                    aria-pressed={on}
                    aria-label={DAY_NAMES[i]}
                    onClick={() => {
                      const days = on ? value.weekdays.filter((d) => d !== i) : [...value.weekdays, i].sort();
                      if (days.length > 0) onChange({ ...value, weekdays: days });
                    }}
                  >
                    {l}
                  </button>
                );
              })}
            </div>
            <label class="inline-field">
              <select class="input" value={value.every} onChange={(e) => onChange({ ...value, every: Number((e.target as HTMLSelectElement).value) })} aria-label="Fréquence des semaines">
                <option value={1}>Chaque semaine</option>
                <option value={2}>Une semaine sur deux</option>
                <option value={3}>Toutes les 3 semaines</option>
                <option value={4}>Toutes les 4 semaines</option>
              </select>
            </label>
          </>
        )}
        {value.kind === 'months' && (
          <div class="row">
            <label class="inline-field">
              <select class="input" value={value.every} onChange={(e) => onChange({ ...value, every: Number((e.target as HTMLSelectElement).value) })} aria-label="Fréquence en mois">
                {[1, 2, 3, 4, 6, 12, 24, 36].map((n) => (
                  <option key={n} value={n}>
                    {n === 1 ? 'Chaque mois' : n === 12 ? 'Chaque année' : n % 12 === 0 ? `Tous les ${n / 12} ans` : `Tous les ${n} mois`}
                  </option>
                ))}
              </select>
            </label>
            <label class="inline-field">
              le
              <input class="input num" type="number" min={1} max={31} value={value.day} onInput={(e) => onChange({ ...value, day: Math.min(31, Math.max(1, Number((e.target as HTMLInputElement).value) || 1)) })} aria-label="Jour du mois" />
            </label>
          </div>
        )}
      </div>
      {value.kind !== 'once' && (
        <label class="toggle compact">
          <span>
            Repartir du jour où c'est fait
            <small>{anchor === 'apres' ? 'Fait en retard ? Le compteur repart de ce jour-là.' : `Calé sur le calendrier : ${describe(value).toLowerCase()}.`}</small>
          </span>
          <input type="checkbox" checked={anchor === 'apres'} onChange={(e) => onAnchor((e.target as HTMLInputElement).checked ? 'apres' : 'calendrier')} />
        </label>
      )}
    </fieldset>
  );
}
