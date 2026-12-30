import { Icon } from '../../shared/pixel/art.tsx';

/** How many beers somebody still has: drawn when they fit, counted when they don't. */
export function Lives({ left, max, size }: { left: number; max: number; size: number }) {
  if (max > 3) return <span className="flex items-center gap-[0.15em] font-display leading-none text-beer" style={{ fontSize: `${size * 1.35}rem` }} aria-label={`${left} chopes`}><Icon name="mug" size={size} />{left}</span>;
  return (
    <span className="flex gap-px" role="img" aria-label={`${left} de ${max} chopes`}>
      {Array.from({ length: max }, (_, i) => <span key={i} className={i < left ? 'text-beer' : 'text-lilac/30'}><Icon name="mug" size={size} /></span>)}
    </span>
  );
}
