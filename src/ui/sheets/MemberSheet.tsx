import { useState } from 'preact/hooks';
import type { Member, Role } from '../../domain/types';
import { MEMBER_COLORS } from '../../domain/types';
import { newId } from '../../domain/id';
import { MEMBER_EMOJIS } from '../../data/templates';
import { useStore } from '../store';
import { Sheet } from '../components/Sheet';
import { Segmented } from '../components/Segmented';
import { Avatar } from '../components/Avatar';

const ROLE_OPTIONS = [
  { value: 'adulte', label: 'Adulte' },
  { value: 'ado', label: 'Ado' },
  { value: 'enfant', label: 'Enfant' },
] as const;

export function MemberForm({ value, onChange }: { value: Member; onChange: (m: Member) => void }) {
  const set = (patch: Partial<Member>) => onChange({ ...value, ...patch });
  return (
    <>
      <div class="member-preview">
        <Avatar member={value} size="xl" />
      </div>
      <label class="field">
        <span>Prénom</span>
        <input value={value.name} maxLength={40} placeholder="Prénom" onInput={(e) => set({ name: (e.target as HTMLInputElement).value })} aria-label="Prénom" />
      </label>
      <div class="field">
        <span class="field-label">Animal totem</span>
        <div class="emoji-grid" role="radiogroup" aria-label="Animal totem">
          {MEMBER_EMOJIS.map((e) => (
            <button key={e} type="button" role="radio" aria-checked={value.emoji === e} class={value.emoji === e ? 'on' : ''} onClick={() => set({ emoji: e })}>
              {e}
            </button>
          ))}
        </div>
      </div>
      <div class="field">
        <span class="field-label">Couleur</span>
        <div class="color-grid" role="radiogroup" aria-label="Couleur">
          {Array.from({ length: MEMBER_COLORS }, (_, i) => (
            <button key={i} type="button" role="radio" aria-checked={value.color === i} aria-label={`Couleur ${i + 1}`} class={`swatch c${i}${value.color === i ? ' on' : ''}`} onClick={() => set({ color: i })} />
          ))}
        </div>
      </div>
      <div class="field">
        <span class="field-label">Rôle</span>
        <Segmented label="Rôle" value={value.role} options={ROLE_OPTIONS} onChange={(role: Role) => set({ role, availability: role === 'enfant' ? 0.3 : role === 'ado' ? 0.5 : value.availability })} />
      </div>
      <label class="field">
        <span>
          Disponibilité : <b>{Math.round(value.availability * 100)} %</b>
        </span>
        <input type="range" min={10} max={100} step={5} value={Math.round(value.availability * 100)} onInput={(e) => set({ availability: Number((e.target as HTMLInputElement).value) / 100 })} aria-label="Disponibilité" />
        <small class="muted small">Sert à fixer une part juste : quelqu'un qui travaille de nuit ou un enfant porte moins.</small>
      </label>
    </>
  );
}

export function newMember(index: number): Member {
  return { id: newId(), name: '', color: index % MEMBER_COLORS, emoji: MEMBER_EMOJIS[index % MEMBER_EMOJIS.length]!, role: 'adulte', availability: 1 };
}

/** Ajout / modification d'un membre du foyer. */
export function MemberSheet({ member, onClose }: { member: Member | null; onClose: () => void }) {
  const { state, dispatch, toast } = useStore();
  const [draft, setDraft] = useState<Member>(() => member ?? newMember(state.members.length));
  const [confirm, setConfirm] = useState(false);
  const isMe = state.settings.me === draft.id;

  const save = () => {
    const name = draft.name.trim();
    if (!name) return;
    if (member) {
      const { id: _id, ...patch } = { ...draft, name };
      dispatch({ type: 'member/update', id: member.id, patch });
    } else {
      dispatch({ type: 'member/add', member: { ...draft, name } });
      // Un nouveau membre adulte rejoint les tours des tâches partagées par tous les adultes.
      const adults = state.members.filter((m) => m.role === 'adulte').map((m) => m.id);
      for (const t of state.tasks) {
        if (draft.role === 'adulte' && adults.length > 0 && adults.every((a) => t.assign.pool.includes(a))) dispatch({ type: 'task/update', id: t.id, patch: { assign: { ...t.assign, pool: [...t.assign.pool, draft.id] } } });
      }
      toast({ text: `Bienvenue ${name} !` });
    }
    onClose();
  };

  return (
    <Sheet title={member ? member.name : 'Nouveau membre'} onClose={onClose}>
      <MemberForm value={draft} onChange={setDraft} />
      <label class="toggle">
        <span>
          C'est moi
          <small>Ce téléphone est celui de {draft.name || 'ce membre'} : « Pour moi » et les points par défaut.</small>
        </span>
        <input type="checkbox" checked={isMe} onChange={(e) => dispatch({ type: 'settings/update', patch: { me: (e.target as HTMLInputElement).checked ? draft.id : null } })} disabled={!member} />
      </label>
      <div class="sheet-actions">
        {member && state.members.length > 1 && (
          <button
            class="btn danger"
            onClick={() => {
              if (!confirm) return setConfirm(true);
              dispatch({ type: 'member/remove', id: member.id });
              onClose();
            }}
          >
            {confirm ? 'Confirmer le départ' : 'Retirer du foyer'}
          </button>
        )}
        <button class="btn" onClick={save} disabled={!draft.name.trim()}>
          {member ? 'Enregistrer' : 'Ajouter'}
        </button>
      </div>
    </Sheet>
  );
}
