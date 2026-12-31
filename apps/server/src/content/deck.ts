import { shuffle } from '../games/text.js';

/**
 * The content of one game: questions, profiles, words. The starter set is in this repository. More can come
 * from a store outside it (see store.ts), and then `read` decides what is fit to be played.
 */
export interface Deck<T> {
  id: string;                          // the same as the game's
  starter: readonly T[];
  min: number;                         // fewer than this is not enough for a match: the starter set is used
  key(item: T): string;                // never changes, so a TV can remember what it has played
  read(data: unknown): T | null;       // null when it is not well formed
  write?(item: T): unknown;            // the opposite, when an item is not kept as it is written
}

const loaded = new Map<string, readonly unknown[]>();

export const itemsOf = <T>(deck: Deck<T>): readonly T[] => (loaded.get(deck.id) as readonly T[] | undefined) ?? deck.starter;

/** Takes what came from outside; returns how many items were kept, or why the starter set stays. */
export function fill(deck: Deck<unknown>, raw: unknown): { kept: number; refused: number } {
  const list = Array.isArray(raw) ? raw : [], keys = new Set<string>();
  const good = list.map((data) => deck.read(data)).filter((x) => x !== null && !keys.has(deck.key(x)) && keys.add(deck.key(x)));
  if (good.length >= deck.min) loaded.set(deck.id, good);
  else loaded.delete(deck.id);
  return { kept: good.length >= deck.min ? good.length : 0, refused: list.length - good.length };
}

/** The whole deck, ready to be used from the top: first what this TV has never had, then what it had longest ago. */
export function deal<T>(deck: Deck<T>, seen: readonly string[] = [], from: readonly T[] = itemsOf(deck)): T[] {
  const age = new Map(seen.map((key, i) => [key, i]));
  const old = from.filter((x) => age.has(deck.key(x))).sort((a, b) => age.get(deck.key(a))! - age.get(deck.key(b))!);
  const half = Math.ceil(old.length / 2);
  // In halves, so a second time around is not in the same order as the first
  return [...shuffle(from.filter((x) => !age.has(deck.key(x)))), ...shuffle(old.slice(0, half)), ...shuffle(old.slice(half))];
}

// ─── Small helpers for `read` ────────────────────────────────────────────────

export const isRecord = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
export const isText = (x: unknown, max: number): x is string => typeof x === 'string' && x.trim() === x && x.length > 0 && x.length <= max;
export const isTexts = (x: unknown, max: number): x is string[] => Array.isArray(x) && x.every((t) => isText(t, max));
