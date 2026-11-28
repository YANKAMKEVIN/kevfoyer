import type { Member } from '../../domain/types';

/** Pastille d'un membre : son animal sur sa couleur. `ghost` pour « qui veut ». */
export function Avatar({ member, size = 'md', ring = false }: { member: Member | undefined; size?: 'sm' | 'md' | 'lg' | 'xl'; ring?: boolean }) {
  if (!member) {
    return (
      <span class={`avatar ${size} ghost`} aria-label="Qui veut" role="img">
        ?
      </span>
    );
  }
  return (
    <span class={`avatar ${size} c${member.color}${ring ? ' ring' : ''}`} role="img" aria-label={member.name}>
      {member.emoji}
    </span>
  );
}
