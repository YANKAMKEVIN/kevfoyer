import { useMemo, useState } from 'preact/hooks';
import type { Asset, Id, Task } from '../../domain/types';
import { relativeDay, shortDate } from '../../domain/dates';
import { effectiveDue, estimateKm, formatKm, health, kmPerDay, kmRemaining, sortedReadings } from '../../domain/maintenance';
import { useStore } from '../store';
import { useComplete } from '../actions';
import type { ScreenProps } from '../App';
import { AssetSheet } from '../sheets/AssetSheet';
import { Avatar } from '../components/Avatar';
import { IconCheck, IconEdit, IconGauge, IconPlus } from '../components/icons';

function CareRow({ task, asset, onOpen }: { task: Task; asset: Asset | undefined; onOpen: (t: Task) => void }) {
  const { state, today } = useStore();
  const complete = useComplete();
  const h = health(task, asset, today);
  const due = effectiveDue(task, asset, today);
  const km = kmRemaining(task, asset, today);
  const who = state.members.find((m) => m.id === task.assign.current);
  return (
    <li class={`care-row ${h.state} cat-${task.category}`}>
      <button class="care-main" onClick={() => onOpen(task)} aria-label={`${task.title}, détails`}>
        <span class="task-emoji" aria-hidden="true">
          {task.emoji}
        </span>
        <span class="task-text">
          <span class="task-title">{task.title}</span>
          <span class="task-meta">
            {due === null ? 'Fait' : h.state === 'retard' ? <b class="late">À faire depuis {relativeDay(due, today).replace('il y a ', '')}</b> : <span>{relativeDay(due, today)}</span>}
            {km !== null && <span>· {km > 0 ? `${formatKm(km)} restants` : 'kilométrage atteint'}</span>}
          </span>
          <span class="gauge" aria-hidden="true">
            <i style={{ width: `${Math.max(4, h.ratio * 100)}%` }} />
          </span>
        </span>
        <Avatar member={who} size="sm" />
      </button>
      <button class="check small" onClick={() => complete(task)} aria-label={`Marquer « ${task.title} » comme fait`}>
        <IconCheck />
      </button>
    </li>
  );
}

function Odometer({ asset }: { asset: Asset }) {
  const { dispatch, today, toast } = useStore();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState('');
  const readings = sortedReadings(asset);
  const last = readings[readings.length - 1];
  const est = estimateKm(asset, today);
  return (
    <div class="odometer card">
      <div class="odo-top">
        <IconGauge />
        <div>
          <span class="odo-km">{est === null ? '— km' : formatKm(est)}</span>
          <span class="muted small">{last ? (last.date === today ? 'relevé aujourd\'hui' : `estimé · dernier relevé le ${shortDate(last.date)}`) : 'aucun relevé'} · ≈ {Math.round(kmPerDay(asset))} km/jour</span>
        </div>
      </div>
      {editing ? (
        <form
          class="row odo-form"
          onSubmit={(e) => {
            e.preventDefault();
            const km = Number(value);
            if (!(km > 0)) return;
            if (last && km < last.km) {
              toast({ text: `Le compteur indiquait déjà ${formatKm(last.km)}.`, tone: 'alerte' });
              return;
            }
            dispatch({ type: 'asset/odometer', id: asset.id, date: today, km });
            setEditing(false);
            setValue('');
            toast({ text: 'Compteur relevé, échéances recalculées' });
          }}
        >
          <input class="input" type="number" inputMode="numeric" autoFocus placeholder={est ? String(est) : 'km'} value={value} onInput={(e) => setValue((e.target as HTMLInputElement).value)} aria-label="Kilométrage au compteur" />
          <button class="btn" type="submit">
            OK
          </button>
        </form>
      ) : (
        <button class="btn ghost block" onClick={() => setEditing(true)}>
          Relever le compteur
        </button>
      )}
    </div>
  );
}

/** Entretien : jauges de santé de la maison et de la voiture, au kilomètre près. */
export function CareScreen({ onOpenTask, onEditTask }: ScreenProps) {
  const { state, today } = useStore();
  const [tab, setTab] = useState<Id | 'tous'>(state.assets[0]?.id ?? 'tous');
  const [assetSheet, setAssetSheet] = useState<{ asset?: Asset; kind?: 'maison' | 'voiture' } | null>(null);
  const asset = state.assets.find((a) => a.id === tab);
  const list = useMemo(() => {
    const byId = new Map(state.assets.map((a) => [a.id, a]));
    return state.tasks
      .filter((t) => !t.archived && (asset ? t.assetId === asset.id : t.assetId !== null || t.category === 'maison' || t.category === 'voiture'))
      .map((t) => ({ t, a: t.assetId ? byId.get(t.assetId) : undefined, due: effectiveDue(t, t.assetId ? byId.get(t.assetId) : undefined, today) ?? '9999' }))
      .sort((x, y) => (x.due < y.due ? -1 : x.due > y.due ? 1 : 0));
  }, [state.tasks, state.assets, asset, today]);
  const urgent = list.filter((x) => health(x.t, x.a, today).state !== 'ok').length;

  return (
    <>
      <header class="screen-head">
        <div>
          <p class="kicker">Entretien</p>
          <h1>
            Tout roule <em>{urgent > 0 ? `· ${urgent} à prévoir` : ''}</em>
          </h1>
        </div>
      </header>

      {state.assets.length === 0 ? (
        <div class="empty care-empty">
          <h3>Rien n'est oublié</h3>
          <p>Ajoutez votre logement et votre véhicule : Foyer surveille les échéances (chaudière, vidange, contrôle technique…) au jour et au kilomètre près.</p>
          <div class="row">
            <button class="btn" onClick={() => setAssetSheet({ kind: 'maison' })}>
              🏠 Le logement
            </button>
            <button class="btn ghost" onClick={() => setAssetSheet({ kind: 'voiture' })}>
              🚗 Un véhicule
            </button>
          </div>
        </div>
      ) : (
        <>
          <div class="chips" role="tablist" aria-label="Biens">
            {state.assets.map((a) => (
              <button key={a.id} role="tab" aria-selected={tab === a.id} class={`chip text${tab === a.id ? ' on' : ''}`} onClick={() => setTab(a.id)}>
                {a.emoji} {a.name}
              </button>
            ))}
            <button role="tab" aria-selected={tab === 'tous'} class={`chip text${tab === 'tous' ? ' on' : ''}`} onClick={() => setTab('tous')}>
              Tout
            </button>
            <button class="chip text add" onClick={() => setAssetSheet({})} aria-label="Ajouter un bien">
              <IconPlus width={16} height={16} /> Ajouter
            </button>
          </div>

          {asset?.kind === 'voiture' && <Odometer asset={asset} />}

          <ul class="care-list">
            {list.map(({ t, a }) => (
              <CareRow key={t.id} task={t} asset={a} onOpen={onOpenTask} />
            ))}
          </ul>
          {list.length === 0 && (
            <div class="empty small">
              <p>Aucun entretien suivi ici pour l'instant.</p>
            </div>
          )}
          <div class="row care-actions">
            <button class="btn ghost" onClick={() => onEditTask(null, { category: asset?.kind ?? 'maison', assetId: asset?.id ?? null, recurrence: { kind: 'months', every: 12, day: 1 }, anchor: 'apres', emoji: '🔧', assign: { mode: 'equilibre', pool: state.members.filter((m) => m.role === 'adulte').map((m) => m.id), current: state.settings.me } })}>
              <IconPlus /> Un entretien
            </button>
            {asset && (
              <button class="btn quiet" onClick={() => setAssetSheet({ asset })} aria-label={`Renommer ${asset.name}`}>
                <IconEdit /> Renommer
              </button>
            )}
          </div>
        </>
      )}
      {assetSheet && <AssetSheet asset={assetSheet.asset} kind={assetSheet.kind} onClose={() => setAssetSheet(null)} />}
    </>
  );
}
