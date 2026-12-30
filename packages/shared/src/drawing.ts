// Live drawing: the phone keeps a list of these, the server checks and stores it, the TV replays it.

export const CANVAS = 240;            // the paper is CANVAS × CANVAS points
export const PEN_COLORS = 10;
export const ERASER = PEN_COLORS;     // the colour after the last one is the paper itself
export const PEN_WIDTHS = [3, 7, 16]; // in points

/** `p` is x, y, x, y… in whole points. */
export type DrawOp =
  | { t: 'line'; c: number; w: number; p: number[] } // pen down
  | { t: 'more'; p: number[] }                       // the same line goes on
  | { t: 'undo' }                                    // takes back the last line, or the last clear
  | { t: 'clear' };

export interface Stroke { c: number; w: number; p: number[] }

export interface DrawingPayload {
  turn: number;
  from: number; // how many operations came before these
  ops: DrawOp[];
}

export interface GalleryItem {
  playerId: string;
  playerName: string;
  word: string;
  hits: number;
  strokes: Stroke[];
}

const MAX_POINTS_PER_OP = 4000;
const isPoints = (p: unknown): p is number[] =>
  Array.isArray(p) && p.length >= 2 && p.length <= MAX_POINTS_PER_OP && p.length % 2 === 0
  && p.every((n) => Number.isInteger(n) && n >= 0 && n <= CANVAS);

/** Rebuilds the operation from what a phone sent, or null when it is not one. */
export function readOp(raw: unknown): DrawOp | null {
  const o = raw as { t?: unknown; c?: unknown; w?: unknown; p?: unknown } | null;
  if (o === null || typeof o !== 'object') return null;
  switch (o.t) {
    case 'undo': case 'clear': return { t: o.t };
    case 'more': return isPoints(o.p) ? { t: 'more', p: o.p } : null;
    case 'line':
      return isPoints(o.p) && Number.isInteger(o.c) && (o.c as number) >= 0 && (o.c as number) <= ERASER && PEN_WIDTHS.includes(o.w as number)
        ? { t: 'line', c: o.c as number, w: o.w as number, p: o.p } : null;
    default: return null;
  }
}

/** What is on the paper after these operations. */
export function strokesOf(ops: readonly DrawOp[]): Stroke[] {
  const done: (Stroke | null)[] = []; // null: the paper was cleared here
  let open = false;
  for (const op of ops) {
    if (op.t === 'line') { done.push({ c: op.c, w: op.w, p: [...op.p] }); open = true; }
    else if (op.t === 'more') { if (open) for (const n of op.p) done[done.length - 1]!.p.push(n); }
    else { open = false; if (op.t === 'undo') done.pop(); else done.push(null); }
  }
  return done.slice(done.lastIndexOf(null) + 1) as Stroke[];
}
