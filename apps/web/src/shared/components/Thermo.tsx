import type { ReactNode } from 'react';
import { Icon } from '../pixel/art.tsx';

const STOPS: [number, number, number][] = [[79, 216, 230], [255, 244, 220], [255, 181, 31], [255, 106, 77]];
const CELLS = 24;
/** Cold to hot, in as many steps as the glass has marks. */
export function heat(value: number): string {
  const at = (Math.max(0, Math.min(100, value)) / 100) * (STOPS.length - 1), i = Math.min(STOPS.length - 2, Math.floor(at)), k = at - i;
  return `rgb(${STOPS[i]!.map((c, j) => Math.round(c + (STOPS[i + 1]![j]! - c) * k)).join(' ')})`;
}
const BAR = `linear-gradient(90deg, ${Array.from({ length: CELLS }, (_, i) => { const c = heat((i / (CELLS - 1)) * 100); return `${c} ${(i / CELLS) * 100}% ${((i + 1) / CELLS) * 100}%`; }).join(', ')})`;

/** A thermometer lying on its side. Whatever goes in `children` is placed over it, in % from the cold end. */
export function Thermo({ cold, hot, height, big = false, gap = 1.1, children }: { cold: string; hot: string; height: number; big?: boolean; gap?: number; children?: ReactNode }) {
  const label = big ? (gap > 2 ? 'text-4xl' : 'text-5xl') : 'text-2xl landscape:text-xl';
  const stack = big ? 'items-center' : 'flex-col';
  return (
    <div className="w-full">
      <div className={`px relative ${big ? '[--n:0.375rem]' : ''}`} style={{ height: `${height}rem`, background: BAR }}>
        <div className="absolute inset-x-0 top-0 h-[18%] bg-white/45" /><div className="absolute inset-x-0 bottom-0 h-[22%] bg-ink/20" />
        <div className="absolute inset-0" style={{ background: 'repeating-linear-gradient(90deg, transparent 0 calc(12.5% - 0.15rem), rgba(28,12,51,.35) calc(12.5% - 0.15rem) 12.5%)', clipPath: 'inset(55% 0 0 0)' }} />
        {children}
      </div>
      <div className={`relative flex items-start justify-between font-display leading-none ${big ? 'gap-10 px-2' : 'gap-4'} ${label}`} style={{ marginTop: `${big ? gap : 0.75}rem` }}>
        <span className={`flex max-w-[48%] gap-[0.25em] text-left text-ciano ${stack} ${big ? '' : 'items-start landscape:flex-row landscape:items-center'}`} data-testid="frio"><Icon name="frio" size={big ? 2.8 : 1.25} />{cold}</span>
        <span className={`flex max-w-[48%] gap-[0.25em] text-right text-[#FF8A6B] ${big ? 'flex-row-reverse items-center' : 'flex-col items-end landscape:flex-row-reverse landscape:items-center'}`} data-testid="quente"><Icon name="fogo" size={big ? 2.8 : 1.25} />{hot}</span>
      </div>
    </div>
  );
}
