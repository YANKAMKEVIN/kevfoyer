/** Effort 1..5 en points pleins / vides. */
export function Effort({ value }: { value: number }) {
  return (
    <span class="effort" role="img" aria-label={`Effort ${value} sur 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <i key={i} class={i <= value ? 'on' : ''} />
      ))}
    </span>
  );
}
