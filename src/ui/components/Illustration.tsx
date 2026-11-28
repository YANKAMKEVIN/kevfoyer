/** Illustrations vectorielles maison (aucune image à télécharger). */
export function HouseArt({ mood = 'calme' }: { mood?: 'calme' | 'fete' }) {
  return (
    <svg class="house-art" viewBox="0 0 220 150" role="img" aria-label={mood === 'fete' ? 'Maison en fête' : 'Maison paisible'}>
      <ellipse cx="110" cy="138" rx="92" ry="8" fill="var(--paper-deep)" />
      <circle cx="176" cy="34" r="16" fill="var(--gold)" opacity="0.9" />
      <path d="M40 74 110 22l70 52v60H40Z" fill="var(--card)" stroke="var(--ink)" stroke-width="3" stroke-linejoin="round" />
      <path d="M28 80 110 18l82 62" fill="none" stroke="var(--accent)" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" />
      <rect x="96" y="92" width="28" height="42" rx="4" fill="var(--accent)" />
      <circle cx="117" cy="114" r="2.2" fill="var(--card)" />
      <rect x="58" y="88" width="24" height="22" rx="4" fill="var(--gold-soft)" stroke="var(--ink)" stroke-width="2.5" />
      <rect x="138" y="88" width="24" height="22" rx="4" fill="var(--gold-soft)" stroke="var(--ink)" stroke-width="2.5" />
      <path d="M70 88v22M58 99h24M150 88v22M138 99h24" stroke="var(--ink)" stroke-width="2" />
      <path d="M146 40V24h12v26" fill="var(--card)" stroke="var(--ink)" stroke-width="3" stroke-linejoin="round" />
      <path d="M22 134c4-14 14-14 18 0M182 134c4-16 16-16 20 0" fill="var(--sage)" />
      {mood === 'fete' && (
        <g class="sparkles">
          <path d="M34 36c1 6 3 8 9 9-6 1-8 3-9 9-1-6-3-8-9-9 6-1 8-3 9-9Z" fill="var(--gold)" />
          <path d="M196 72c.8 4 2 5.4 6 6-4 .8-5.2 2-6 6-.8-4-2-5.2-6-6 4-.6 5.2-2 6-6Z" fill="var(--c4)" />
          <path d="M80 30c.6 3.4 1.6 4.4 5 5-3.4.6-4.4 1.6-5 5-.6-3.4-1.6-4.4-5-5 3.4-.6 4.4-1.6 5-5Z" fill="var(--c2)" />
          <circle cx="58" cy="58" r="3" fill="var(--c5)" />
          <circle cx="168" cy="62" r="2.5" fill="var(--c6)" />
        </g>
      )}
    </svg>
  );
}
