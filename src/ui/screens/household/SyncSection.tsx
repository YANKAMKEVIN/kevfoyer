import { useState } from 'preact/hooks';
import { formatCode, inviteLink, normalizeCode } from '../../../sync/code';
import { useStore } from '../../store';
import type { SyncApi } from '../../useSync';
import { Sheet } from '../../components/Sheet';
import { Avatar } from '../../components/Avatar';
import { IconLink, IconShare } from '../../components/icons';

export const STATUS_LABEL: Record<SyncApi['status'], string> = {
  inactif: 'Pas de partage',
  connexion: 'Connexion…',
  'en-ligne': 'En direct',
  'hors-ligne': 'Hors ligne : vos changements partiront au retour du réseau',
  introuvable: 'Aucun foyer avec ce code',
  erreur: 'Partage indisponible pour le moment',
};

/** Partage en direct : les mêmes tâches, tours et points sur le téléphone de chaque membre. */
export function SyncSection() {
  const { sync, toast, state, dispatch } = useStore();
  const [joining, setJoining] = useState(false);
  const [leaving, setLeaving] = useState(false);
  if (!sync.available) return null;

  const invite = async () => {
    if (!sync.code) return;
    const link = inviteLink(location.href, sync.code);
    const text = `Rejoins « ${state.settings.householdName} » sur Foyer : ${link}\nCode du foyer : ${formatCode(sync.code)}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Foyer', text });
        return;
      }
    } catch (e) {
      if ((e as Error).name === 'AbortError') return;
    }
    try {
      await navigator.clipboard.writeText(text);
      toast({ text: 'Invitation copiée dans le presse-papiers' });
    } catch {
      toast({ text: 'Impossible de copier automatiquement', tone: 'alerte' });
    }
  };

  const tone = sync.status === 'en-ligne' ? '' : sync.status === 'connexion' || sync.status === 'hors-ligne' ? 'attente' : 'alerte';
  const askWho = sync.code && sync.status === 'en-ligne' && !state.settings.me && state.members.length > 0;

  return (
    <section aria-labelledby="h-partage">
      <h2 class="section-title" id="h-partage">
        Partage en direct
      </h2>
      <div class="card stack-gap">
        {!sync.code ? (
          <>
            <p class="muted small">Chaque membre voit les mêmes tâches sur son téléphone : ce qui est fait chez l'un est coché chez tous, et l'équilibre des points est le même partout.</p>
            <button class="btn block" onClick={sync.create}>
              <IconShare /> Partager le foyer
            </button>
            <button class="btn ghost block" onClick={() => setJoining(true)}>
              <IconLink /> Rejoindre avec un code
            </button>
          </>
        ) : (
          <>
            <p class={`sync-status ${tone}`} role="status" data-testid="sync-status" data-status={sync.status}>
              <span class="sync-dot" aria-hidden="true" />
              {STATUS_LABEL[sync.status]}
            </p>
            <p class="muted small">
              Code du foyer : <strong class="sync-code" data-testid="sync-code">{formatCode(sync.code)}</strong>
              <br />
              Gardez-le pour la famille : il suffit pour voir et modifier le foyer.
            </p>
            {askWho && (
              <div class="sync-who" role="group" aria-labelledby="sync-who-label">
                <p class="field-label" id="sync-who-label">
                  Qui utilise ce téléphone ?
                </p>
                <div class="sync-who-list">
                  {state.members.map((m) => (
                    <button key={m.id} class="chip" onClick={() => dispatch({ type: 'settings/update', patch: { me: m.id } })}>
                      <Avatar member={m} /> {m.name}
                    </button>
                  ))}
                </div>
              </div>
            )}
            <button class="btn block" onClick={() => void invite()}>
              <IconShare /> Inviter un membre
            </button>
            {sync.status === 'introuvable' && (
              <button class="btn ghost block" onClick={() => setJoining(true)}>
                Corriger le code
              </button>
            )}
            <button class="btn quiet block" onClick={() => setLeaving(true)}>
              Arrêter le partage sur ce téléphone
            </button>
          </>
        )}
      </div>
      {joining && (
        <JoinSheet
          onClose={() => setJoining(false)}
          onJoin={(c) => {
            sync.join(c);
            setJoining(false);
          }}
        />
      )}
      {leaving && (
        <Sheet title="Arrêter le partage" onClose={() => setLeaving(false)}>
          <p class="muted">Le foyer reste sur ce téléphone, mais ne sera plus mis à jour avec celui des autres. Vous pourrez le rejoindre à nouveau avec le code.</p>
          <div class="sheet-actions">
            <button type="button" class="btn ghost" onClick={() => setLeaving(false)}>
              Annuler
            </button>
            <button
              type="button"
              class="btn danger"
              onClick={() => {
                sync.leave();
                setLeaving(false);
              }}
            >
              Arrêter
            </button>
          </div>
        </Sheet>
      )}
    </section>
  );
}

export function JoinSheet({ initial = '', onClose, onJoin, replaces = true }: { initial?: string; onClose: () => void; onJoin: (code: string) => void; replaces?: boolean }) {
  const [value, setValue] = useState(initial);
  const code = normalizeCode(value);
  return (
    <Sheet title="Rejoindre un foyer" onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (code) onJoin(code);
        }}
      >
        <label class="field">
          <span>Code du foyer</span>
          <input
            class="sync-input"
            value={value}
            placeholder="XXXX-XXXX-XXXX"
            autoCapitalize="characters"
            autoComplete="off"
            spellcheck={false}
            data-testid="sync-join-code"
            onInput={(e) => setValue((e.target as HTMLInputElement).value)}
          />
        </label>
        <p class="muted small">{replaces ? 'Les membres et les tâches de ce téléphone seront remplacés par ceux du foyer.' : 'Le code se trouve dans Foyer, sur le téléphone de la personne qui a partagé.'}</p>
        <div class="sheet-actions">
          <button type="button" class="btn ghost" onClick={onClose}>
            Annuler
          </button>
          <button type="submit" class="btn" disabled={!code}>
            Rejoindre
          </button>
        </div>
      </form>
    </Sheet>
  );
}
