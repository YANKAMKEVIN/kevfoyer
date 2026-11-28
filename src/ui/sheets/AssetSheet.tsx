import { useState } from 'preact/hooks';
import type { Asset, AssetKind } from '../../domain/types';
import { newId } from '../../domain/id';
import { TEMPLATES } from '../../data/templates';
import { fromTemplate } from '../../domain/tasks';
import { useStore } from '../store';
import { Sheet } from '../components/Sheet';
import { Segmented } from '../components/Segmented';

const KINDS = [
  { value: 'maison', label: '🏠 Logement' },
  { value: 'voiture', label: '🚗 Véhicule' },
] as const;

/** Ajouter (ou renommer) un bien à entretenir ; propose les entretiens courants. */
export function AssetSheet({ asset, kind: initialKind = 'maison', onClose }: { asset?: Asset | undefined; kind?: AssetKind | undefined; onClose: () => void }) {
  const { state, dispatch, today, toast } = useStore();
  const [kind, setKind] = useState<AssetKind>(asset?.kind ?? initialKind);
  const [name, setName] = useState(asset?.name ?? (initialKind === 'voiture' ? 'La voiture' : 'La maison'));
  const [km, setKm] = useState('');
  const [withTasks, setWithTasks] = useState(true);
  const emoji = kind === 'voiture' ? '🚗' : '🏠';

  const save = () => {
    if (asset) {
      dispatch({ type: 'asset/update', id: asset.id, patch: { name: name.trim() || asset.name } });
      onClose();
      return;
    }
    const id = newId();
    const odometer = kind === 'voiture' && Number(km) > 0 ? [{ date: today, km: Math.round(Number(km)) }] : [];
    dispatch({ type: 'asset/add', asset: { id, name: name.trim() || (kind === 'voiture' ? 'La voiture' : 'La maison'), kind, emoji, odometer } });
    if (withTasks) {
      const existing = new Set(state.tasks.map((t) => t.title));
      const tasks = TEMPLATES.filter((t) => t.pack === kind && !existing.has(t.title)).map((tpl) =>
        fromTemplate(tpl, state.members, { id: newId(), today, at: Date.now(), by: state.settings.me, assetId: id, odometer: odometer[0]?.km ?? null }),
      );
      dispatch({ type: 'task/addMany', tasks });
      toast({ text: `${tasks.length} entretiens ajoutés pour ${name}` });
    }
    onClose();
  };

  return (
    <Sheet title={asset ? 'Renommer' : 'Nouveau bien'} onClose={onClose}>
      {!asset && <Segmented label="Type de bien" value={kind} options={KINDS} onChange={(k) => { setKind(k); setName(k === 'voiture' ? 'La voiture' : 'La maison'); }} />}
      <label class="field spaced">
        <span>Nom</span>
        <input value={name} maxLength={40} onInput={(e) => setName((e.target as HTMLInputElement).value)} />
      </label>
      {!asset && kind === 'voiture' && (
        <label class="field">
          <span>Kilométrage actuel</span>
          <input type="number" inputMode="numeric" min={0} placeholder="Ex. 48 500" value={km} onInput={(e) => setKm((e.target as HTMLInputElement).value)} />
        </label>
      )}
      {!asset && (
        <label class="toggle">
          <span>
            Ajouter les entretiens courants
            <small>{kind === 'voiture' ? 'Vidange, pneus, contrôle technique, assurance…' : 'Chaudière, détecteurs, hotte, VMC…'}</small>
          </span>
          <input type="checkbox" checked={withTasks} onChange={(e) => setWithTasks((e.target as HTMLInputElement).checked)} />
        </label>
      )}
      <div class="sheet-actions">
        {asset && (
          <button
            class="btn danger"
            onClick={() => {
              dispatch({ type: 'asset/remove', id: asset.id });
              onClose();
            }}
          >
            Retirer
          </button>
        )}
        <button class="btn" onClick={save}>
          {asset ? 'Enregistrer' : 'Ajouter'}
        </button>
      </div>
    </Sheet>
  );
}
