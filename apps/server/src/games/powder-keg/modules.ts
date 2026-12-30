import { DIAL_MAX, KEG_COLORS, LABEL_NAMES, LAMPS, TAP_PAIRS, VALVE_LIQUIDS } from '@tv-party-games/shared';
import type { ManualPage, ModuleKind, ModuleView } from '@tv-party-games/shared';
import { shuffle } from '../text.js';

/*
 * The manual is written first and the barrels are built from it, so there is always exactly one way
 * out of each module. Everything here is plain data: who sees what is decided in the definition.
 */

export const KINDS: ModuleKind[] = ['hoses', 'taps', 'valve', 'labels', 'lights'];
export const TAPS_LISTED = 8;
export const COLUMN_SIZE = 6;

interface HoseRule { text: string; fits: (hoses: number[]) => boolean; cut: (hoses: number[]) => number }

export interface Manual {
  rules: HoseRule[];       // the last one always fits
  taps: { names: string[]; below: number; lowGoesDown: boolean };
  valve: number[][];       // [lamp][liquid]
  columns: number[][];
  lights: number[];        // flash -> what to press
}

export type Module = { solved: boolean } & (
  | { kind: 'hoses'; hoses: number[]; cut: number }
  | { kind: 'taps'; taps: string[]; pressure: number; order: number[]; open: number[] }
  | { kind: 'valve'; liquid: number; lamp: number; target: number; heldAt: number | null }
  | { kind: 'labels'; labels: number[]; order: number[]; pressed: number[] }
  | { kind: 'lights'; flashes: number[]; answers: number[]; stage: number; typed: number }
);

const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const roll = (n: number) => Math.floor(Math.random() * n);
const pickOne = <T>(list: readonly T[]): T => list[roll(list.length)]!;

// ─── The manual ──────────────────────────────────────────────────────────────

const PLACES: { text: string; at: (n: number) => number }[] = [
  { text: 'a primeira', at: () => 0 }, { text: 'a segunda', at: () => 1 }, { text: 'a terceira', at: () => 2 }, { text: 'a última', at: (n) => n - 1 },
];

function writeRules(): HoseRule[] {
  const colors = shuffle(range(KEG_COLORS.length));
  const place = (): Pick<HoseRule, 'cut'> & { words: string } => { const p = pickOne(PLACES); return { words: `corte ${p.text}`, cut: (h) => p.at(h.length) }; };
  const count = (h: number[], c: number) => h.filter((x) => x === c).length;
  const rule = (when: string, fits: HoseRule['fits'], then = place()): HoseRule => ({ text: `${when}, ${then.words}.`, fits, cut: then.cut });
  const [none, one, many, first, last] = colors as [number, number, number, number, number];
  const it = (c: number) => KEG_COLORS[c]!;
  const ruled = shuffle([
    rule(`Se não houver mangueira ${it(none).name}`, (h) => count(h, none) === 0),
    rule(`Se houver só uma mangueira ${it(one).name}`, (h) => count(h, one) === 1, Math.random() < 0.5 ? place() : { words: `corte a ${it(one).name}`, cut: (h) => h.indexOf(one) }),
    rule(`Se houver duas ou mais mangueiras ${it(many).plural}`, (h) => count(h, many) > 1, Math.random() < 0.5 ? place() : { words: `corte a última ${it(many).name}`, cut: (h) => h.lastIndexOf(many) }),
    rule(`Se a primeira for ${it(first).name}`, (h) => h[0] === first),
    rule(`Se a última for ${it(last).name}`, (h) => h[h.length - 1] === last),
  ]);
  const other = place();
  return [...ruled, { text: `Se nada disso servir, ${other.words}.`, fits: () => true, cut: other.cut }];
}

export function writeManual(): Manual {
  const pairs = shuffle(TAP_PAIRS).slice(0, TAPS_LISTED / 2);
  // Every lamp and every liquid with numbers of their own as far as possible, so a guess is just a guess
  const valve = range(LAMPS).map(() => shuffle(range(DIAL_MAX).map((n) => n + 1)).slice(0, VALVE_LIQUIDS.length));
  return {
    rules: writeRules(),
    taps: { names: shuffle(pairs.flat()), below: 4 + roll(3), lowGoesDown: Math.random() < 0.5 },
    valve,
    columns: writeColumns(),
    // Never the colour that flashed: "just repeat it" would hardly need a manual
    lights: derangement(LAMPS),
  };
}

function derangement(n: number): number[] {
  for (;;) { const list = shuffle(range(n)); if (list.every((x, i) => x !== i)) return list; }
}

/** Every label shows up at least once and no two columns share four of them. */
function writeColumns(): number[][] {
  const all = range(LABEL_NAMES.length);
  for (;;) {
    const spare = shuffle(all);
    const columns = range(4).map((k) => { const own = spare.slice(k * 4, (k + 1) * 4); return shuffle([...own, ...shuffle(all.filter((x) => !own.includes(x))).slice(0, COLUMN_SIZE - own.length)]); });
    if (columns.every((a, i) => columns.every((b, j) => i === j || a.filter((x) => b.includes(x)).length < 4))) return columns;
  }
}

// ─── The barrel ──────────────────────────────────────────────────────────────

/** `level` grows with the rounds: more hoses, longer light shows. */
export function buildModule(kind: ModuleKind, m: Manual, level: number): Module {
  switch (kind) {
    case 'hoses': {
      const n = level > 1 ? 5 : 4, wanted = roll(m.rules.length);
      const verdict = (h: number[]) => m.rules.findIndex((r) => r.fits(h));
      let hoses = range(n).map(() => roll(KEG_COLORS.length));
      // Otherwise the first two rules would settle nearly every barrel
      for (let i = 0; i < 300 && verdict(hoses) !== wanted; i++) hoses = range(n).map(() => roll(KEG_COLORS.length));
      return { kind, solved: false, hoses, cut: m.rules[verdict(hoses)]!.cut(hoses) };
    }
    case 'taps': {
      const { names, below, lowGoesDown } = m.taps;
      const twins = pickOne(TAP_PAIRS.filter(([a]) => names.includes(a)));
      const taps = shuffle([...twins, ...shuffle(names.filter((x) => !(twins as readonly string[]).includes(x))).slice(0, 2)]);
      const pressure = 1 + roll(9), listed = names.filter((x) => taps.includes(x)).map((x) => taps.indexOf(x));
      return { kind, solved: false, taps, pressure, order: (pressure < below) === lowGoesDown ? listed : listed.reverse(), open: [] };
    }
    case 'valve': {
      const liquid = roll(VALVE_LIQUIDS.length), lamp = roll(LAMPS);
      return { kind, solved: false, liquid, lamp, target: m.valve[lamp]![liquid]!, heldAt: null };
    }
    case 'labels': {
      const chosen = shuffle(pickOne(m.columns)).slice(0, 4), column = m.columns.find((c) => chosen.every((x) => c.includes(x)))!;
      return { kind, solved: false, labels: chosen, order: column.filter((x) => chosen.includes(x)).map((x) => chosen.indexOf(x)), pressed: [] };
    }
    case 'lights': {
      const flashes = range(level > 2 ? 4 : 3).map(() => roll(LAMPS));
      return { kind, solved: false, flashes, answers: flashes.map((f) => m.lights[f]!), stage: 1, typed: 0 };
    }
  }
}

/** The way out, as somebody would shout it. */
export function answerIn(m: Module): string {
  switch (m.kind) {
    case 'hoses': return String(m.cut);
    case 'taps': return m.order.map((i) => m.taps[i]).join();
    case 'valve': return String(m.target);
    case 'labels': return m.order.map((i) => m.labels[i]).join();
    case 'lights': return m.answers.join();
  }
}

// ─── What each person sees ───────────────────────────────────────────────────

/** Without the answers, and only the part of the light show that has already played. */
export function viewOf(m: Module): ModuleView {
  const { solved } = m;
  switch (m.kind) {
    case 'hoses': return { kind: m.kind, solved, hoses: m.hoses };
    case 'taps': return { kind: m.kind, solved, taps: m.taps, pressure: m.pressure, open: m.open };
    case 'valve': return { kind: m.kind, solved, liquid: m.liquid, lamp: m.heldAt === null ? null : m.lamp };
    case 'labels': return { kind: m.kind, solved, labels: m.labels, pressed: m.pressed };
    case 'lights': return { kind: m.kind, solved, flashes: m.flashes.slice(0, m.stage), typed: m.typed, stage: Math.min(m.stage, m.flashes.length), stages: m.flashes.length };
  }
}

/** The pages for these modules: whole, or the first or second half of each. */
export function pagesOf(m: Manual, kinds: ModuleKind[], part: 1 | 2 | null): ManualPage[] {
  const half = <T>(list: T[]): T[] => (part === null ? list : part === 1 ? list.slice(0, list.length / 2) : list.slice(list.length / 2));
  return kinds.map((kind): ManualPage => {
    switch (kind) {
      case 'hoses': return { kind, rules: half(m.rules.map(({ text }, i) => ({ n: i + 1, text }))), of: m.rules.length };
      case 'taps': return { kind, names: half(m.taps.names.map((name, i) => ({ n: i + 1, name }))), of: m.taps.names.length, below: m.taps.below, lowGoesDown: m.taps.lowGoesDown };
      case 'valve': return { kind, rows: half(m.valve.map((at, lamp) => ({ lamp, at }))) };
      case 'labels': return { kind, columns: half(m.columns) };
      case 'lights': return { kind, rows: half(m.lights.map((to, from) => ({ from, to }))) };
    }
  });
}

// ─── Hands on the barrel ─────────────────────────────────────────────────────

/** Touching part `at` of a module. `null` when it changes nothing. */
export function touch(m: Module, at: number): { module: Module; ok: boolean } | null {
  if (m.solved) return null;
  switch (m.kind) {
    case 'hoses': return m.hoses[at] === undefined ? null : at === m.cut ? { module: { ...m, solved: true }, ok: true } : { module: m, ok: false };
    case 'taps': {
      if (m.taps[at] === undefined || m.open.includes(at)) return null;
      if (m.order[m.open.length] !== at) return { module: m, ok: false };
      const open = [...m.open, at];
      return { module: { ...m, open, solved: open.length === m.order.length }, ok: true };
    }
    case 'labels': {
      if (m.labels[at] === undefined || m.pressed.includes(at)) return null;
      if (m.order[m.pressed.length] !== at) return { module: m, ok: false };
      const pressed = [...m.pressed, at];
      return { module: { ...m, pressed, solved: pressed.length === m.order.length }, ok: true };
    }
    case 'lights': {
      if (at < 0 || at >= LAMPS) return null;
      if (m.answers[m.typed] !== at) return { module: { ...m, typed: 0 }, ok: false };
      if (m.typed + 1 < m.stage) return { module: { ...m, typed: m.typed + 1 }, ok: true };
      return { module: { ...m, typed: 0, stage: m.stage + 1, solved: m.stage === m.answers.length }, ok: true };
    }
    case 'valve': return null; // held, not touched
  }
}
