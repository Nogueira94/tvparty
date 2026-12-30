import { useMemo } from 'react';

const COLORS = ['#FFB51F', '#FF6B9A', '#4FD8E6', '#8BE06A', '#FFF4DC'];

export function Confetti({ count = 60 }: { count?: number }) {
  const bits = useMemo(() => Array.from({ length: count }, (_, i) => ({
    left: `${Math.random() * 100}%`,
    background: COLORS[i % COLORS.length],
    width: `${0.5 + Math.random() * 0.6}rem`,
    height: `${0.5 + Math.random() * 0.9}rem`,
    animation: `confetti ${3 + Math.random() * 3}s ${-Math.random() * 6}s linear infinite`,
  })), [count]);
  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden>
      {bits.map((style, i) => <i key={i} className="absolute top-0 block" style={style} />)}
    </div>
  );
}
