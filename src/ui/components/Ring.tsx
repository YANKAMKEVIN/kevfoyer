/** Anneau de progression (fait / prévu), dessiné en SVG. */
export function Ring({ done, total, size = 84 }: { done: number; total: number; size?: number }) {
  const r = (size - 10) / 2;
  const c = 2 * Math.PI * r;
  const p = total === 0 ? 1 : Math.min(1, done / total);
  return (
    <svg class="ring" width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`${done} sur ${total} faites`}>
      <circle cx={size / 2} cy={size / 2} r={r} class="ring-track" />
      {p > 0 && <circle cx={size / 2} cy={size / 2} r={r} class="ring-fill" stroke-dasharray={`${c * p} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />}
      <text x="50%" y="50%" dy="0.36em" text-anchor="middle" class="ring-text">
        {total === 0 ? '✓' : `${done}/${total}`}
      </text>
    </svg>
  );
}
