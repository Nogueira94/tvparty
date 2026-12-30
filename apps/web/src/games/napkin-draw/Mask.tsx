/** The word as far as everybody knows it: a dash per letter, `width` rem at most. */
export function Mask({ mask, width, most }: { mask: string; width: number; most: number }) {
  const units = [...mask].reduce((sum, ch) => sum + (ch === ' ' ? 0.6 : 1), 0);
  const cell = Math.min(most, width / units);
  const missing = [...mask].filter((ch) => ch === '_').length;
  return (
    <div className="flex justify-center font-display leading-none" style={{ fontSize: `${cell * 1.35}rem` }} data-testid="letters" data-mask={mask} role="img"
      aria-label={`Palavra: ${mask.replace(/_/g, ' ').trim() || ''} faltam ${missing} letras`}>
      {[...mask].map((ch, i) => (ch === ' ' ? <span key={i} style={{ width: `${cell * 0.6}rem` }} /> : (
        <span key={i} className="flex justify-center" style={{ width: `${cell}rem`, height: '1em' }}>
          {ch === '_' ? <span className="mt-[0.74em] h-[0.12em] w-[78%] bg-ink" /> : <span className={/[\p{L}\p{N}]/u.test(ch) ? 'text-[#2A6FDB]' : ''}>{ch}</span>}
        </span>
      )))}
    </div>
  );
}
