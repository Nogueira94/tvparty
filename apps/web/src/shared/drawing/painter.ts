import { CANVAS, ERASER, strokesOf } from '@tv-party-games/shared';
import type { DrawOp, Stroke } from '@tv-party-games/shared';

/** Felt-tip pens that read on white paper, in the order the server knows them by. */
export const PENS = [
  { name: 'Preto', hex: '#1C0C33' }, { name: 'Cinza', hex: '#8F88A0' }, { name: 'Marrom', hex: '#8A4B22' }, { name: 'Vermelho', hex: '#E0352B' }, { name: 'Laranja', hex: '#FF8A1F' },
  { name: 'Amarelo', hex: '#FFC61F' }, { name: 'Verde', hex: '#3E9F3A' }, { name: 'Azul', hex: '#2A6FDB' }, { name: 'Roxo', hex: '#7A4CC0' }, { name: 'Rosa', hex: '#FF6B9A' },
] as const;

const INKS = PENS.map(({ hex }) => {
  const n = parseInt(hex.slice(1), 16);
  return ((0xff << 24) | ((n & 0xff) << 16) | (n & 0xff00) | (n >> 16)) >>> 0; // little-endian RGBA
});

/** Half the width of a round tip at each of its rows. */
const tips = new Map<number, number[]>();
function tip(w: number): number[] {
  let rows = tips.get(w);
  if (!rows) {
    const r = Math.floor(w / 2);
    rows = Array.from({ length: 2 * r + 1 }, (_, i) => Math.floor(Math.sqrt((w / 2) ** 2 - (i - r) ** 2)));
    tips.set(w, rows);
  }
  return rows;
}

/** Draws hard-edged lines, so a drawing is pixel art like everything else on screen. */
export class Painter {
  private readonly image = new ImageData(CANVAS, CANVAS);
  private readonly pixels = new Uint32Array(this.image.data.buffer);
  private ink = 0;
  private w = 3;
  private x = 0;
  private y = 0;
  private open = false;
  private done: readonly DrawOp[] = [];

  constructor(private readonly ctx: CanvasRenderingContext2D) {}

  line({ c, w, p }: Stroke): void {
    this.ink = c === ERASER ? 0 : INKS[c] ?? INKS[0]!;
    this.w = w;
    this.x = p[0]!;
    this.y = p[1]!;
    this.open = true;
    this.stamp(this.x, this.y);
    this.more(p.slice(2));
  }

  more(p: readonly number[]): void {
    if (!this.open) return;
    for (let i = 0; i < p.length; i += 2) this.to(p[i]!, p[i + 1]!);
  }

  show(): void { this.ctx.putImageData(this.image, 0, 0); }

  redraw(strokes: readonly Stroke[]): void {
    this.pixels.fill(0);
    for (const s of strokes) this.line(s);
    this.open = false;
  }

  /** Brings the paper to this list of operations, doing only what is new when it can. */
  sync(ops: readonly DrawOp[]): void {
    const fresh = ops.slice(this.done.length);
    const goesOn = ops.length >= this.done.length && (!this.done.length || ops[0] === this.done[0]);
    if (goesOn && fresh.every((o) => o.t === 'line' || o.t === 'more')) {
      for (const o of fresh) if (o.t === 'line') this.line(o); else if (o.t === 'more') this.more(o.p);
    } else {
      this.redraw(strokesOf(ops));
      const last = ops[ops.length - 1];
      this.open = last?.t === 'line' || last?.t === 'more';
    }
    this.done = ops;
    this.show();
  }

  private to(x: number, y: number): void {
    const dx = Math.abs(x - this.x), dy = Math.abs(y - this.y), steps = Math.max(dx, dy);
    const fromX = this.x, fromY = this.y;
    for (let i = 1; i <= steps; i++) this.stamp(Math.round(fromX + ((x - fromX) * i) / steps), Math.round(fromY + ((y - fromY) * i) / steps));
    this.x = x;
    this.y = y;
  }

  private stamp(cx: number, cy: number): void {
    const rows = tip(this.w), r = (rows.length - 1) / 2;
    for (let i = 0; i < rows.length; i++) {
      const y = cy + i - r;
      if (y < 0 || y >= CANVAS) continue;
      const from = Math.max(0, cx - rows[i]!), to = Math.min(CANVAS - 1, cx + rows[i]!);
      if (from <= to) this.pixels.fill(this.ink, y * CANVAS + from, y * CANVAS + to + 1);
    }
  }
}
