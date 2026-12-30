import type { ReactNode } from 'react';
import { motion } from 'framer-motion';

// One quarter of an azulejo, mirrored both ways into a full 16 × 16 tile.
const QUARTER = [
  'bb.....a',
  'b.a...a.',
  '.aa..a..',
  '....ab..',
  '...abb..',
  '..a.bba.',
  '.a...abb',
  'a.....bb',
];
const TILE = (() => {
  const top = QUARTER.map((r) => r + [...r].reverse().join(''));
  const rows = [...top, ...[...top].reverse()];
  let a = '', b = '';
  rows.forEach((row, y) => [...row].forEach((c, x) => {
    if (c === 'a') a += `M${x} ${y}h1v1h-1z`;
    if (c === 'b') b += `M${x} ${y}h1v1h-1z`;
  }));
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 17 17' shape-rendering='crispEdges'><path fill='#2E1653' d='M0 0h17v17H0z'/><path fill='#38205F' d='${a}'/><path fill='#432873' d='${b}'/><path fill='#221040' d='M16 0h1v17H0v-1h16z'/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
})();

const BUBBLES = Array.from({ length: 14 }, (_, i) => ({
  left: `${(i * 37 + 11) % 100}%`,
  size: 0.4 + ((i * 7) % 5) * 0.18,
  duration: 9 + ((i * 5) % 9),
  delay: -((i * 13) % 17),
}));

/** The room everything happens in: tiled wall, wooden counter. `counter` is its height in rem. */
export function BarScene({ counter, children }: { counter: number; children: ReactNode }) {
  return (
    <div className="relative w-full h-full overflow-hidden bg-night [overflow:clip]">
      <div className="absolute inset-0 pixelated" style={{ backgroundImage: TILE, backgroundSize: '6.8rem 6.8rem' }} />
      <div className="absolute inset-0" style={{ background: 'radial-gradient(ellipse 75% 70% at 50% 38%, transparent 0%, rgba(28,12,51,.55) 70%, rgba(28,12,51,.9) 100%)' }} />

      <div className="absolute inset-0" aria-hidden>
        {BUBBLES.map((b, i) => (
          <i key={i} className="absolute bottom-0 block bg-beer/70"
            style={{ left: b.left, width: `${b.size}rem`, height: `${b.size}rem`, animation: `rise ${b.duration}s ${b.delay}s linear infinite` }} />
        ))}
      </div>

      <motion.div
        className="absolute inset-x-0 bottom-0"
        initial={false}
        animate={{ height: `${counter}rem` }}
        transition={{ duration: 0.45, ease: [0.2, 0.9, 0.3, 1] }}
        aria-hidden
      >
        <div className="h-3 bg-[#E0A15C]" />
        <div className="h-1.5 bg-[#A8622C]" />
        <div className="h-1 bg-ink" />
        <div className="h-full" style={{ background: 'repeating-linear-gradient(90deg, #6B3719 0 11.4rem, #4A230E 11.4rem 11.8rem, #7A411F 11.8rem 12.2rem)' }}>
          <div className="h-2 bg-ink/35" />
        </div>
      </motion.div>

      <div className="relative w-full h-full">{children}</div>
    </div>
  );
}
