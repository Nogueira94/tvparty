import { memo } from 'react';

export type Palette = Record<string, string>;

export interface SpriteArt {
  rows: string[]; // one char per pixel; '.' or ' ' is transparent
  palette: Palette;
}

interface Built { w: number; h: number; paths: [string, string][] }

const INK = '#1C0C33';
const cache = new WeakMap<SpriteArt, Built>();

/** Crop to the drawing, add a one-pixel outline and merge each colour into one path (no seams). */
function build(art: SpriteArt, outline: boolean): Built {
  const cells = new Map<string, string>();
  let x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1;
  art.rows.forEach((row, y) => [...row].forEach((ch, x) => {
    const color = art.palette[ch];
    if (!color) return;
    cells.set(`${x},${y}`, color);
    x0 = Math.min(x0, x); x1 = Math.max(x1, x);
    y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }));

  if (outline) {
    for (const key of [...cells.keys()]) {
      const [x, y] = key.split(',').map(Number) as [number, number];
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const k = `${x + dx},${y + dy}`;
        if (!cells.has(k)) cells.set(k, INK);
      }
    }
    x0--; y0--; x1++; y1++;
  }

  const byColor = new Map<string, string>();
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const c = cells.get(`${x},${y}`);
      if (!c) continue;
      let run = 1;
      while (cells.get(`${x + run},${y}`) === c) run++;
      byColor.set(c, `${byColor.get(c) ?? ''}M${x - x0} ${y - y0}h${run}v1h-${run}z`);
      x += run - 1;
    }
  }
  return { w: x1 - x0 + 1, h: y1 - y0 + 1, paths: [...byColor] };
}

interface Props {
  art: SpriteArt;
  size: number | string; // number = rem
  outline?: boolean;
  className?: string;
  label?: string;
}

/** Draws pixel art as crisp SVG inside a square, standing on its bottom edge. */
export const PixelSprite = memo(function PixelSprite({ art, size, outline = true, className = '', label }: Props) {
  let b = cache.get(art);
  if (!b) { b = build(art, outline); cache.set(art, b); }
  const side = typeof size === 'number' ? `${size}rem` : size;
  return (
    <svg
      viewBox={`0 0 ${b.w} ${b.h}`}
      preserveAspectRatio="xMidYMax meet"
      shapeRendering="crispEdges"
      style={{ width: side, height: side, flexShrink: 0, display: 'block' }}
      className={className}
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
    >
      {b.paths.map(([fill, d]) => <path key={fill} fill={fill} d={d} />)}
    </svg>
  );
});
