import { Icon } from '../../shared/pixel/art.tsx';

/** Result of a guess: filled = right place, hollow = right cap in the wrong place. */
export function Pips({ exact, partial, size }: { exact: number; partial: number; size: number }) {
  const box = { width: `${size}rem`, height: `${size}rem` };
  return (
    <span className="inline-flex items-center gap-1" role="img" aria-label={`${exact} no lugar, ${partial} fora do lugar`}>
      {Array.from({ length: 4 }, (_, i) => (
        i < exact ? <span key={i} className="flex items-center justify-center bg-lima text-ink" style={box}><Icon name="check" size={size * 0.7} /></span>
        : i < exact + partial ? <span key={i} className="flex items-center justify-center bg-beer text-ink" style={box}><Icon name="swap" size={size * 0.7} /></span>
        : <span key={i} className="bg-ink/70" style={box} />
      ))}
    </span>
  );
}
