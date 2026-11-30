import { useState } from 'preact/hooks';
import type { Asset, Member } from '../../domain/types';
import { newId } from '../../domain/id';
import { fromTemplate } from '../../domain/tasks';
import { PACK_INFO, PACKS, TEMPLATES, type Pack } from '../../data/templates';
import { buildDemo } from '../../data/demo';
import { useStore } from '../store';
import { Avatar } from '../components/Avatar';
import { HouseArt } from '../components/Illustration';
import { IconCheck, IconClose, IconPlus } from '../components/icons';
import { MemberForm, newMember } from '../sheets/MemberSheet';
import { Sheet } from '../components/Sheet';
import { JoinSheet, STATUS_LABEL } from './household/SyncSection';

type Step = 'bienvenue' | 'foyer' | 'packs';

/** Accueil guidé : le foyer, ses membres, et les familles de tâches à installer. */
export function Onboarding() {
  const { dispatch, today, sync } = useStore();
  const [step, setStep] = useState<Step>('bienvenue');
  const [joining, setJoining] = useState(false);
  const [name, setName] = useState('');
  const [members, setMembers] = useState<Member[]>(() => [newMember(0)]);
  const [editing, setEditing] = useState<number | null>(null);
  const [packs, setPacks] = useState<Set<Pack>>(new Set(['essentiel']));
  const valid = members.filter((m) => m.name.trim());

  const finish = () => {
    const ms = valid.map((m) => ({ ...m, name: m.name.trim() }));
    const assets: Asset[] = [];
    if (packs.has('maison')) assets.push({ id: newId(), name: 'La maison', kind: 'maison', emoji: '🏠', odometer: [] });
    if (packs.has('voiture')) assets.push({ id: newId(), name: 'La voiture', kind: 'voiture', emoji: '🚗', odometer: [] });
    const tasks = TEMPLATES.filter((t) => packs.has(t.pack)).map((tpl) =>
      fromTemplate(tpl, ms, { id: newId(), today, at: Date.now(), by: ms[0]?.id ?? null, assetId: assets.find((a) => a.kind === tpl.category)?.id ?? null }),
    );
    dispatch({ type: 'onboarding/complete', householdName: name || (ms[0] ? `Le foyer de ${ms[0].name}` : 'Notre foyer'), members: ms, tasks, assets, me: ms[0]?.id ?? null });
  };

  // Un code est saisi : on attend le foyer partagé (l'accueil se termine dès qu'il arrive).
  if (sync.code) {
    const lost = sync.status === 'introuvable' || sync.status === 'erreur';
    return (
      <main class="onboarding welcome">
        <HouseArt mood={lost ? 'calme' : 'fete'} />
        <h1>{lost ? 'Foyer introuvable' : 'On rejoint votre foyer…'}</h1>
        <p class="lede" role="status" data-testid="sync-status" data-status={sync.status}>
          {lost ? 'Vérifiez le code auprès de la personne qui a partagé le foyer.' : STATUS_LABEL[sync.status]}
        </p>
        <div class="ob-actions">
          {lost && (
            <button class="btn block" onClick={() => setJoining(true)}>
              Corriger le code
            </button>
          )}
          <button class="btn ghost block" onClick={sync.leave}>
            {lost ? 'Revenir à l’accueil' : 'Annuler'}
          </button>
        </div>
        {joining && (
          <JoinSheet
            replaces={false}
            onClose={() => setJoining(false)}
            onJoin={(c) => {
              setJoining(false);
              // Repartir de zéro, même si le code corrigé est identique.
              sync.leave();
              window.setTimeout(() => sync.join(c), 0);
            }}
          />
        )}
      </main>
    );
  }

  if (step === 'bienvenue') {
    return (
      <main class="onboarding welcome">
        <div class="brand">
          <svg class="brand-mark" viewBox="0 0 512 512" aria-hidden="true">
            <rect width="512" height="512" rx="112" fill="var(--accent)" />
            <path d="M128 244 256 140l128 104v128a24 24 0 0 1-24 24H152a24 24 0 0 1-24-24Z" fill="#fffaf1" />
            <path d="M104 256 256 132l152 124" fill="none" stroke="#262b3b" stroke-width="34" stroke-linecap="round" stroke-linejoin="round" />
            <path d="m200 318 40 40 76-84" fill="none" stroke="#4c8a69" stroke-width="30" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
          Foyer
        </div>
        <HouseArt mood="fete" />
        <h1>
          La maison tourne.
          <br />
          <em>Personne ne porte tout.</em>
        </h1>
        <p class="lede">Tours de rôle équitables, tâches qui reviennent toutes seules, charge mentale enfin visible, entretien de la maison et de la voiture sans oubli.</p>
        <div class="ob-actions">
          <button class="btn block" onClick={() => setStep('foyer')}>
            Créer notre foyer
          </button>
          <button class="btn ghost block" onClick={() => dispatch({ type: 'state/replace', state: buildDemo(today) })}>
            Découvrir avec un foyer exemple
          </button>
          {sync.available && (
            <button class="btn quiet block" onClick={() => setJoining(true)}>
              Rejoindre un foyer déjà créé
            </button>
          )}
        </div>
        {joining && (
          <JoinSheet
            replaces={false}
            onClose={() => setJoining(false)}
            onJoin={(c) => {
              setJoining(false);
              sync.join(c);
            }}
          />
        )}
      </main>
    );
  }

  if (step === 'foyer') {
    return (
      <main class="onboarding">
        <p class="kicker">Étape 1 sur 2</p>
        <h1>Qui vit ici ?</h1>
        <label class="field spaced">
          <span>Nom du foyer</span>
          <input value={name} maxLength={40} placeholder="Ex. La maison des Martin" onInput={(e) => setName((e.target as HTMLInputElement).value)} />
        </label>
        <ul class="ob-members">
          {members.map((m, i) => (
            <li key={m.id} class="card ob-member">
              <button class="ob-avatar" onClick={() => setEditing(i)} aria-label={`Personnaliser ${m.name || 'ce membre'}`}>
                <Avatar member={m} size="lg" />
              </button>
              <input class="input" value={m.name} placeholder={i === 0 ? 'Votre prénom' : 'Prénom'} maxLength={40} aria-label={`Prénom du membre ${i + 1}`} onInput={(e) => setMembers((ms) => ms.map((x, j) => (j === i ? { ...x, name: (e.target as HTMLInputElement).value } : x)))} />
              <select class="input role" value={m.role} aria-label={`Rôle du membre ${i + 1}`} onChange={(e) => setMembers((ms) => ms.map((x, j) => (j === i ? { ...x, role: (e.target as HTMLSelectElement).value as Member['role'], availability: { adulte: 1, ado: 0.5, enfant: 0.3 }[(e.target as HTMLSelectElement).value as Member['role']] } : x)))}>
                <option value="adulte">Adulte</option>
                <option value="ado">Ado</option>
                <option value="enfant">Enfant</option>
              </select>
              {members.length > 1 && (
                <button class="icon-btn" onClick={() => setMembers((ms) => ms.filter((_, j) => j !== i))} aria-label="Retirer">
                  <IconClose />
                </button>
              )}
            </li>
          ))}
        </ul>
        <button class="btn quiet" onClick={() => setMembers((ms) => [...ms, newMember(ms.length)])}>
          <IconPlus /> Ajouter quelqu'un
        </button>
        <div class="ob-actions">
          <button class="btn block" disabled={valid.length === 0} onClick={() => setStep('packs')}>
            Continuer
          </button>
        </div>
        {editing !== null && members[editing] && (
          <Sheet title="Personnaliser" onClose={() => setEditing(null)}>
            <MemberForm value={members[editing]!} onChange={(m) => setMembers((ms) => ms.map((x, j) => (j === editing ? m : x)))} />
            <button class="btn block" onClick={() => setEditing(null)}>
              OK
            </button>
          </Sheet>
        )}
      </main>
    );
  }

  return (
    <main class="onboarding">
      <p class="kicker">Étape 2 sur 2</p>
      <h1>Qu'y a-t-il à faire ?</h1>
      <p class="lede">Choisissez des familles de tâches : rythmes, efforts et répartition sont déjà réglés. Tout reste modifiable.</p>
      <div class="packs">
        {PACKS.map((p) => {
          const on = packs.has(p);
          const count = TEMPLATES.filter((t) => t.pack === p).length;
          return (
            <button
              key={p}
              class={`pack${on ? ' on' : ''}`}
              aria-pressed={on}
              onClick={() =>
                setPacks((s) => {
                  const n = new Set(s);
                  if (n.has(p)) n.delete(p);
                  else n.add(p);
                  return n;
                })
              }
            >
              <span class="pack-emoji" aria-hidden="true">
                {PACK_INFO[p].emoji}
              </span>
              <b>{PACK_INFO[p].label}</b>
              <small>
                {PACK_INFO[p].hint} · {count} tâches
              </small>
              <span class="tick" aria-hidden="true">
                {on && <IconCheck />}
              </span>
            </button>
          );
        })}
      </div>
      <div class="ob-actions">
        <button class="btn block" onClick={finish}>
          C'est parti
        </button>
        <button class="btn quiet block" onClick={() => setStep('foyer')}>
          Retour
        </button>
      </div>
    </main>
  );
}
