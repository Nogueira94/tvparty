import { shuffle } from '../text.js';

/*
 * The little tasks of Last Call. The server makes them up and decides who got them right;
 * the phone only says what the finger did and how long it took.
 */

export type Kind = 'fill' | 'fly' | 'bottle' | 'bill' | 'odd_one' | 'boss_says' | 'hands_off' | 'sequence' | 'toast' | 'wipe';

export type Challenge =
  | { kind: 'fill'; line: number; tol: number; speed: number }        // % of the glass, % per second
  | { kind: 'fly'; hits: number; path: [number, number][]; hopMs: number }
  | { kind: 'bottle'; count: number }
  | { kind: 'bill'; terms: number[]; options: number[] }
  | { kind: 'odd_one'; cells: number; odd: number; twist: number }
  | { kind: 'boss_says'; who: 'caneco' | 'waiter' }
  | { kind: 'hands_off' }
  | { kind: 'sequence'; spots: number[] }                              // cells of a 4 × 4 grid, in order
  | { kind: 'toast'; tol: number; swingMs: number }
  | { kind: 'wipe'; spots: number[] };

export const KINDS: Kind[] = ['fill', 'fly', 'bottle', 'bill', 'odd_one', 'boss_says', 'hands_off', 'sequence', 'toast', 'wipe'];

const BASE_MS: Record<Kind, number> = {
  fill: 6000, fly: 6500, bottle: 5000, bill: 7000, odd_one: 7000, boss_says: 3200, hands_off: 4000, sequence: 7500, toast: 6000, wipe: 6500,
};
/** `no` counts the tasks of the round from 1: every one is a little shorter, down to 60 %. */
export const limitFor = (kind: Kind, no: number) => Math.round((BASE_MS[kind] * Math.max(0.6, 1 - 0.035 * (no - 1))) / 100) * 100;

const int = (from: number, to: number) => from + Math.floor(Math.random() * (to - from + 1));
const cells = (n: number, of: number) => shuffle(Array.from({ length: of }, (_, i) => i)).slice(0, n);

export function make(kind: Kind, no: number): Challenge {
  switch (kind) {
    case 'fill': return { kind, line: int(50, 86), tol: Math.max(5, 9 - Math.floor(no / 3)), speed: Math.min(80, 38 + no * 3) };
    case 'fly': return { kind, hits: no < 4 ? 2 : no < 9 ? 3 : 4, hopMs: Math.max(520, 950 - no * 35), path: Array.from({ length: 24 }, () => [int(8, 92), int(8, 92)]) };
    case 'bottle': return { kind, count: no < 4 ? 2 : no < 9 ? 3 : 4 };
    case 'bill': {
      const top = no < 5 ? 9 : 15, terms = Array.from({ length: no < 3 ? 2 : 3 }, () => int(2, top));
      const total = terms.reduce((a, b) => a + b, 0);
      const wrong = shuffle([-10, -3, -2, -1, 1, 2, 3, 10].filter((d) => total + d > 0)).slice(0, 3);
      return { kind, terms, options: shuffle([total, ...wrong.map((d) => total + d)]) };
    }
    case 'odd_one': { const n = no < 4 ? 12 : no < 9 ? 16 : 20; return { kind, cells: n, odd: int(0, n - 1), twist: int(0, 3) }; }
    case 'boss_says': return { kind, who: Math.random() < 0.5 ? 'caneco' : 'waiter' };
    case 'hands_off': return { kind };
    case 'sequence': return { kind, spots: cells(no < 4 ? 5 : no < 9 ? 6 : 8, 16) };
    case 'toast': return { kind, tol: Math.max(8, 14 - Math.floor(no / 2)), swingMs: Math.max(1100, 1900 - no * 60) };
    case 'wipe': return { kind, spots: cells(no < 4 ? 4 : no < 9 ? 5 : 6, 12) };
  }
}

/** Is there somebody slower or less precise to pick on? Not when the task was to do nothing. */
export const isRanked = (c: Challenge) => c.kind !== 'hands_off' && !(c.kind === 'boss_says' && c.who === 'waiter');

/** `rank`: the lower the better, among those who got it right. */
export function judge(c: Challenge, value: unknown, ms: number): { ok: boolean; rank: number } {
  const n = typeof value === 'number' && Number.isFinite(value) ? value : null;
  const right = (ok: boolean, rank = ms) => ({ ok, rank: ok ? rank : Infinity });
  switch (c.kind) {
    // Aim first; the clock only splits equals
    case 'fill': return right(n !== null && Math.abs(n - c.line) <= c.tol, Math.round(Math.abs((n ?? 0) - c.line) * 10) * 1e5 + ms);
    case 'toast': return right(n !== null && Math.abs(n) <= c.tol, Math.round(Math.abs(n ?? 0) * 10) * 1e5 + ms);
    case 'fly': return right(n !== null && n >= c.hits);
    case 'bottle': return right(n !== null && n >= c.count);
    case 'bill': return right(n !== null && c.options[n] === c.terms.reduce((a, b) => a + b, 0));
    case 'odd_one': return right(n === c.odd);
    case 'boss_says': return right(value === (c.who === 'caneco'));
    case 'hands_off': return right(value === false);
    case 'sequence': case 'wipe': return right(n !== null && n >= c.spots.length);
  }
}
