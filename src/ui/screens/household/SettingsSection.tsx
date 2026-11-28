import { useRef, useState } from 'preact/hooks';
import type { Theme } from '../../../domain/types';
import { emptyState } from '../../../domain/initial';
import { exportJSON, importJSON } from '../../../storage/backup';
import { useStore } from '../../store';
import { Segmented } from '../../components/Segmented';
import { IconDownload, IconUpload } from '../../components/icons';

const THEME_OPTIONS = [
  { value: 'auto', label: 'Auto' },
  { value: 'clair', label: 'Clair' },
  { value: 'sombre', label: 'Sombre' },
] as const;

/** Préférences, sauvegarde (export / import) et remise à zéro. */
export function SettingsSection() {
  const { state, dispatch, today, toast } = useStore();
  const file = useRef<HTMLInputElement>(null);
  const [reset, setReset] = useState(false);

  const download = () => {
    const blob = new Blob([exportJSON(state, Date.now())], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `foyer-${today}.json`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast({ text: 'Sauvegarde exportée' });
  };

  const upload = async (f: File) => {
    const r = importJSON(await f.text());
    if (!r.state) {
      toast({ text: r.warnings[0] ?? 'Import impossible', tone: 'alerte' });
      return;
    }
    const previous = state;
    dispatch({ type: 'state/replace', state: r.state });
    toast({ text: `Foyer importé : ${r.state.members.length} membres, ${r.state.tasks.length} tâches`, undo: () => dispatch({ type: 'state/replace', state: previous }) });
  };

  return (
    <>
      <section aria-labelledby="h-prefs">
        <h2 class="section-title" id="h-prefs">
          Préférences
        </h2>
        <div class="card stack-gap">
          <div class="field">
            <span class="field-label">Apparence</span>
            <Segmented label="Apparence" value={state.settings.theme} options={THEME_OPTIONS} onChange={(theme: Theme) => dispatch({ type: 'settings/update', patch: { theme } })} />
          </div>
          <label class="field">
            <span>Ce téléphone est celui de</span>
            <select value={state.settings.me ?? ''} onChange={(e) => dispatch({ type: 'settings/update', patch: { me: (e.target as HTMLSelectElement).value || null } })}>
              <option value="">Personne en particulier</option>
              {state.members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.emoji} {m.name}
                </option>
              ))}
            </select>
          </label>
          <label class="field">
            <span>Nom du foyer</span>
            <input value={state.settings.householdName} maxLength={40} onChange={(e) => dispatch({ type: 'settings/update', patch: { householdName: (e.target as HTMLInputElement).value.trim() || 'Notre foyer' } })} />
          </label>
        </div>
      </section>

      <section aria-labelledby="h-sauvegarde">
        <h2 class="section-title" id="h-sauvegarde">
          Sauvegarde
        </h2>
        <div class="card stack-gap">
          <p class="muted small">Vos données restent sur ce téléphone, même hors ligne. Exportez un fichier pour les garder en lieu sûr ou les copier sur un autre appareil.</p>
          <div class="row">
            <button class="btn ghost" onClick={download}>
              <IconDownload /> Exporter
            </button>
            <button class="btn ghost" onClick={() => file.current?.click()}>
              <IconUpload /> Importer
            </button>
          </div>
          <input
            ref={file}
            type="file"
            accept="application/json,.json"
            hidden
            aria-label="Fichier de sauvegarde"
            onChange={(e) => {
              const f = (e.target as HTMLInputElement).files?.[0];
              if (f) void upload(f);
              (e.target as HTMLInputElement).value = '';
            }}
          />
          <button
            class="btn danger block"
            onClick={() => {
              if (!reset) return setReset(true);
              dispatch({ type: 'state/replace', state: emptyState() });
            }}
          >
            {reset ? 'Vraiment tout effacer ? Touchez encore' : 'Tout effacer et recommencer'}
          </button>
        </div>
      </section>

      <footer class="about">
        <p>
          <b>Foyer</b> · version {__APP_VERSION__}
        </p>
        <p>Fait avec soin pour que la maison tourne sans que personne ne porte tout.</p>
      </footer>
    </>
  );
}
