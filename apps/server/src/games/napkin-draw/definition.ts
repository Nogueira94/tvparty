import { readOp, strokesOf } from '@tv-party-games/shared';
import type { DrawOp, GalleryItem, GameDefinition, MobileControllerType, PlayedItem, Player, TVViewType } from '@tv-party-games/shared';
import { shuffle } from '../text.js';
import { judge } from './guess.js';
import { groupSchedule, soloSchedule } from './schedule.js';
import type { TeamIndex, Turn } from './schedule.js';
import { deal, itemsOf } from '../../content/deck.js';
import { CATEGORIES, napkinDeck } from './words.js';
import type { Word } from './words.js';

/*
 * One person draws on their phone, the TV shows it live on a bar napkin and everybody else types
 * what they think it is. The word itself only ever goes to the phone of whoever draws.
 */

// ─── Types ───────────────────────────────────────────────────────────────────

export type NapkinDrawMode = 'individual' | 'group';

export type NapkinDrawSubPhase =
  | 'teams'    // who plays with whom, in teams only
  | 'choosing'  // three words, pick one
  | 'drawing'  // drawing and guessing against the clock
  | 'end';     // the word and the points

export interface Hit { id: string; points: number }

export interface NapkinDrawPublicState {
  subPhase: NapkinDrawSubPhase;
  mode: NapkinDrawMode;
  turn: number; // from 0
  totalTurns: number;
  teams: [{ ids: string[]; score: number }, { ids: string[]; score: number }] | null; // group only
  scores: Record<string, number> | null; // individual only
  drawerId: string | null;
  drawerName: string | null;
  turnTeam: TeamIndex | null;
  category: string | null;  // unknown while they choose among several
  mask: string | null;      // the word with "_" for the letters nobody knows yet
  word: string | null;      // only when the turn is over
  hits: Hit[];              // in the order they got it
  guessers: number;
  wrong: { n: number; id: string; text: string }[]; // the latest misses, oldest first
  drawerPoints: number;
  teamPoints: [number, number] | null; // this turn, group only
  counted: number;          // how many guesses count for each team
  skipped: boolean;         // whoever was going to draw was not there
  timeLeftMs: number;
  totalTimeMs: number;
}

export interface NapkinDrawPrivateState {
  words: { text: string; category: string }[] | null; // to choose from, for whoever draws
  word: string | null;      // for whoever draws, and for those who got it
  lastGuess: { n: number; text: string; close: boolean } | null;
}

export type NapkinDrawAction =
  | { type: 'choose'; data: { index: number } }
  | { type: 'guess'; data: { text: string } };

interface NapkinDrawState {
  mode: NapkinDrawMode;
  names: Map<string, string>;
  teams: [string[], string[]]; // empty when everybody plays for themselves
  teamScores: [number, number];
  scores: Map<string, number>;
  schedule: Turn[];
  turnMs: number;
  mixed: boolean;
  deck: Word[];
  used: Word[];            // oldest first
  turn: number;
  subPhase: NapkinDrawSubPhase;
  since: number;
  choices: Word[];
  word: Word | null;
  shown: number[];         // which letters of the word the hints gave away
  ops: DrawOp[];
  points: number;          // how long the drawing is, to know when it is too much
  hits: Hit[];
  effort: number;          // what the drawing earned so far, 0..1 for each hit
  wrong: { n: number; id: string; text: string }[];
  guessNo: number;
  lastGuess: Map<string, { n: number; text: string; close: boolean }>;
  drawerPoints: number;
  teamPoints: [number, number];
  skipped: boolean;
  gallery: GalleryItem[];
  offlineSince: Map<string, number>;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

export const TEAMS_MS = 7_000;
export const CHOOSE_MS = 15_000;
export const END_MS = 3_000;
export const TURN_OPTIONS_MS = [60_000, 90_000, 120_000];
export const DEFAULT_TURN_MS = 90_000;
export const GROUP_MIN = 4;
/** Points for getting it, by order of arrival; the last value serves everybody after. */
export const PRIZES = [300, 250, 220, 200, 180, 160, 140, 120, 100];
export const DRAWER_MOST = 300;
/** A hit at the very last second still pays the drawer this much of its share. */
const LATE_SHARE = 0.4;
/** When the first letter and then another one appear, as a part of the time. */
export const HINTS_AT = [0.5, 0.75];
export const SWAP_MS = 8_000;
export const BLANK_MS = 20_000;
const MAX_OPS = 8_000;
const MAX_POINTS = 60_000; // numbers, so half as many points
const MAX_GUESS = 40;
const WRONG_KEPT = 6;

const prize = (place: number) => PRIZES[Math.min(place, PRIZES.length - 1)]!;
const now = (s: NapkinDrawState): Turn => s.schedule[s.turn]!;
const isHere = (s: NapkinDrawState, id: string) => !s.offlineSince.has(id);
const missingFor = (s: NapkinDrawState, id: string) => Date.now() - (s.offlineSince.get(id) ?? Infinity);
const teamOf = (s: NapkinDrawState, id: string): TeamIndex | null => (s.teams[0].includes(id) ? 0 : s.teams[1].includes(id) ? 1 : null);
const phaseMs = (s: NapkinDrawState) => ({ teams: TEAMS_MS, choosing: CHOOSE_MS, drawing: s.turnMs, end: END_MS })[s.subPhase];
const guessersOf = (s: NapkinDrawState) => [...s.names.keys()].filter((id) => id !== now(s).drawerId);
const got = (s: NapkinDrawState, id: string) => s.hits.some((h) => h.id === id);

/** Three words from the top of the pile, from three categories when they are mixed. */
function offer(s: NapkinDrawState): Pick<NapkinDrawState, 'choices' | 'deck' | 'used'> {
  // A long night can go through every word: then the ones played longest ago come back
  const back = s.deck.length < 9 ? Math.ceil(s.used.length / 2) : 0;
  const deck = [...s.deck, ...shuffle(s.used.slice(0, back))];
  const choices: Word[] = [];
  for (const w of deck) {
    if (choices.length < 3 && !(s.mixed && choices.some((c) => c.category === w.category))) choices.push(w);
  }
  return { choices, deck: deck.filter((w) => !choices.includes(w)), used: s.used.slice(back) };
}

function startTurn(s: NapkinDrawState): NapkinDrawState {
  return {
    ...s, ...offer(s), subPhase: 'choosing', since: Date.now(), word: null, shown: [], ops: [], points: 0, hits: [], effort: 0,
    wrong: [], lastGuess: new Map(), drawerPoints: 0, teamPoints: [0, 0], skipped: false,
  };
}

function choose(s: NapkinDrawState, index: number): NapkinDrawState {
  const word = s.choices[index] ?? s.choices[0]!;
  // The other two go back under the pile
  return { ...s, subPhase: 'drawing', since: Date.now(), word, used: [...s.used, word], deck: [...s.deck, ...s.choices.filter((w) => w !== word)], choices: [] };
}

/** How many guesses count for each team: as many as the smaller side has people guessing. */
function countedPerTeam(s: NapkinDrawState): number {
  if (s.mode !== 'group') return 0;
  const able = guessersOf(s).filter((id) => isHere(s, id) || got(s, id));
  return Math.min(...([0, 1] as const).map((t) => able.filter((id) => teamOf(s, id) === t).length));
}

function teamPointsNow(s: NapkinDrawState): [number, number] {
  const top = countedPerTeam(s), { team } = now(s);
  // Hits are in order, so the first of each team are also its best
  return ([0, 1] as const).map((t) => s.hits.filter((h) => teamOf(s, h.id) === t).slice(0, top).reduce((sum, h) => sum + h.points, 0)
    + (team === t ? s.drawerPoints : 0)) as [number, number];
}

function finish(s: NapkinDrawState, skipped = false): NapkinDrawState {
  const { drawerId } = now(s);
  const done: NapkinDrawState = { ...s, subPhase: 'end', since: Date.now(), choices: [], skipped };
  const strokes = strokesOf(s.ops);
  if (s.word && strokes.length) {
    done.gallery = [...s.gallery, { playerId: drawerId, playerName: s.names.get(drawerId) ?? '', word: s.word.text, hits: s.hits.length, strokes }];
  }
  if (s.mode === 'group') {
    done.teamPoints = teamPointsNow(s);
    done.teamScores = [s.teamScores[0] + done.teamPoints[0], s.teamScores[1] + done.teamPoints[1]];
  } else {
    done.scores = new Map(s.scores);
    for (const { id, points } of [...s.hits, { id: drawerId, points: s.drawerPoints }]) done.scores.set(id, (done.scores.get(id) ?? 0) + points);
  }
  return done;
}

/** Nobody left to wait for? */
function settle(s: NapkinDrawState): NapkinDrawState {
  return s.subPhase === 'drawing' && s.hits.length > 0 && guessersOf(s).every((id) => got(s, id) || !isHere(s, id)) ? finish(s) : s;
}

/** Somebody who draws later goes now. In teams, only a team mate. */
function swapDrawer(s: NapkinDrawState): NapkinDrawState {
  const { team } = now(s);
  const at = s.schedule.findIndex((t, i) => i > s.turn && t.team === team && isHere(s, t.drawerId));
  if (at < 0) return finish(s, true);
  const schedule = [...s.schedule];
  [schedule[s.turn], schedule[at]] = [schedule[at]!, schedule[s.turn]!];
  return startTurn({ ...s, schedule, deck: [...s.deck, ...s.choices] });
}

const isLetter = (ch: string) => /[\p{L}\p{N}]/u.test(ch);

/** The first letter, then one more somewhere. Short words keep their second secret. */
function hint(s: NapkinDrawState): NapkinDrawState {
  const letters = [...s.word!.text].flatMap((ch, i) => (isLetter(ch) ? [i] : []));
  const due = HINTS_AT.filter((part) => Date.now() - s.since >= part * s.turnMs).length;
  if (due <= s.shown.length || s.shown.length >= (letters.length > 4 ? 2 : 1)) return s;
  const hidden = letters.filter((i) => !s.shown.includes(i));
  return { ...s, shown: [...s.shown, s.shown.length ? hidden[Math.floor(Math.random() * hidden.length)]! : hidden[0]!] };
}

const maskOf = (s: NapkinDrawState) => (s.word ? [...s.word.text].map((ch, i) => (isLetter(ch) && !s.shown.includes(i) ? '_' : ch)).join('') : null);

function guess(s: NapkinDrawState, playerId: string, raw: unknown): NapkinDrawState {
  const text = typeof raw === 'string' ? raw.trim().replace(/\s+/g, ' ').slice(0, MAX_GUESS) : '';
  if (!text || !s.word || !s.names.has(playerId) || playerId === now(s).drawerId || got(s, playerId)) return s;
  const verdict = judge(text, s.word.answers);
  const guessNo = s.guessNo + 1;
  if (verdict === 'right') {
    const left = Math.max(0, 1 - (Date.now() - s.since) / s.turnMs);
    const effort = s.effort + LATE_SHARE + (1 - LATE_SHARE) * left;
    const next = { ...s, guessNo, effort, hits: [...s.hits, { id: playerId, points: prize(s.hits.length) }] };
    return settle({ ...next, drawerPoints: Math.round((DRAWER_MOST * effort) / guessersOf(s).length / 10) * 10 });
  }
  const close = verdict === 'almost';
  return {
    ...s, guessNo,
    lastGuess: new Map(s.lastGuess).set(playerId, { n: guessNo, text, close }),
    // A near miss would give it away, so only its owner hears about it
    wrong: close ? s.wrong : [...s.wrong, { n: guessNo, id: playerId, text }].slice(-WRONG_KEPT),
  };
}

// ─── Definition ──────────────────────────────────────────────────────────────

export const napkinDrawDefinition: GameDefinition<
  NapkinDrawState,
  NapkinDrawAction,
  NapkinDrawPublicState,
  NapkinDrawPrivateState
> = {
  info: {
    id: 'napkin-draw',
    name: 'Guardanapo',
    description: 'Um desenha no celular, o desenho aparece na TV e a mesa toda tenta adivinhar.',
    emoji: '✏️',
    minPlayers: 3,
    maxPlayers: 20,
    estimatedMinutes: 10,
    totalRounds: 1,
    tags: ['drawing', 'words', 'teams'],
    roundOptions: [1, 2, 3], // how many times each person draws
  },

  refuse(players, settings) {
    return settings['napkinDrawMode'] === 'group' && players < GROUP_MIN ? `Em grupo, este jogo precisa de pelo menos ${GROUP_MIN} jogadores.` : null;
  },

  initialize(players: Player[], rounds: number, settings: Record<string, unknown> = {}, seen?: readonly string[]): NapkinDrawState {
    const order = shuffle(players.map((p) => p.id));
    // Somebody may have left during the countdown: too few for teams still play, each on their own
    const mode: NapkinDrawMode = settings['napkinDrawMode'] === 'group' && order.length >= GROUP_MIN ? 'group' : 'individual';
    const teams: [string[], string[]] = mode === 'group' ? [order.filter((_, i) => i % 2 === 0), order.filter((_, i) => i % 2 === 1)] : [[], []];
    const only = CATEGORIES.find((c) => c.id === settings['napkinDrawCategory']);
    const turnMs = settings['napkinDrawTurnMs'];
    const base: NapkinDrawState = {
      mode,
      names: new Map(players.map((p) => [p.id, p.name])),
      teams,
      teamScores: [0, 0],
      scores: new Map(players.map((p) => [p.id, 0])),
      schedule: mode === 'group' ? groupSchedule(teams, rounds, Math.random() < 0.5 ? 0 : 1) : soloSchedule(order, rounds),
      turnMs: typeof turnMs === 'number' && TURN_OPTIONS_MS.includes(turnMs) ? turnMs : DEFAULT_TURN_MS,
      mixed: !only,
      deck: deal(napkinDeck, seen, itemsOf(napkinDeck).filter((w) => !only || w.category === only)),
      used: [],
      turn: 0,
      subPhase: 'teams',
      since: Date.now(),
      choices: [],
      word: null,
      shown: [],
      ops: [],
      points: 0,
      hits: [],
      effort: 0,
      wrong: [],
      guessNo: 0,
      lastGuess: new Map(),
      drawerPoints: 0,
      teamPoints: [0, 0],
      skipped: false,
      gallery: [],
      offlineSince: new Map(),
    };
    return mode === 'group' ? base : startTurn(base);
  },

  handleAction(state: NapkinDrawState, playerId: string, action: NapkinDrawAction): NapkinDrawState {
    const data = action.data as { index?: unknown; text?: unknown } | null;
    if (state.subPhase === 'choosing') {
      const index = data?.index;
      return action.type === 'choose' && playerId === now(state).drawerId && typeof index === 'number' && state.choices[index] ? choose(state, index) : state;
    }
    if (state.subPhase !== 'drawing' || action.type !== 'guess') return state;
    if (Date.now() - state.since >= state.turnMs) return state; // too late, the next tick ends the turn
    return guess(state, playerId, data?.text);
  },

  draw(state: NapkinDrawState, playerId: string, payload: unknown) {
    const have = state.ops.length;
    const { turn, from, ops } = (payload ?? {}) as { turn?: unknown; from?: unknown; ops?: unknown };
    const no = { state, ok: false, count: have };
    if (state.subPhase !== 'drawing' || playerId !== now(state).drawerId || turn !== state.turn || !Array.isArray(ops)) return no;
    // Pieces missing before these: the phone sees the count and goes back to it
    if (!Number.isInteger(from) || (from as number) < 0 || (from as number) > have) return no;
    const fresh = ops.slice(have - (from as number), have - (from as number) + MAX_OPS).map(readOp); // what came twice is skipped
    if (fresh.includes(null)) return no;
    const added = fresh as DrawOp[];
    const points = added.reduce((sum, op) => sum + ('p' in op ? op.p.length : 0), state.points);
    if (have + added.length > MAX_OPS || points > MAX_POINTS) return { ...no, full: true };
    return { state: added.length ? { ...state, points, ops: [...state.ops, ...added] } : state, ok: true, count: have + added.length };
  },

  getDrawing(state: NapkinDrawState) {
    return state.subPhase === 'teams' ? null : { turn: state.turn, from: 0, ops: state.ops, by: now(state).drawerId };
  },

  getGallery(state: NapkinDrawState): GalleryItem[] {
    return state.gallery;
  },

  setActivePlayers(state: NapkinDrawState, activeIds: string[]): NapkinDrawState {
    const offlineSince = new Map<string, number>();
    for (const id of state.names.keys()) if (!activeIds.includes(id)) offlineSince.set(id, state.offlineSince.get(id) ?? Date.now());
    return settle({ ...state, offlineSince });
  },

  tick(state: NapkinDrawState): NapkinDrawState {
    const elapsed = Date.now() - state.since;
    if (state.subPhase === 'teams') return elapsed >= TEAMS_MS ? startTurn(state) : state;
    if (state.subPhase === 'end') return state;
    const gone = missingFor(state, now(state).drawerId);
    if (state.subPhase === 'choosing') {
      if (gone >= SWAP_MS) return swapDrawer(state);
      return elapsed >= CHOOSE_MS && isHere(state, now(state).drawerId) ? choose(state, 0) : state;
    }
    if (elapsed >= state.turnMs) return finish(state);
    if (gone >= BLANK_MS && !strokesOf(state.ops).length && !state.hits.length) return finish(state, true);
    return hint(state);
  },

  getPlayed(state: NapkinDrawState): PlayedItem[] {
    return state.word ? [{ key: napkinDeck.key(state.word), answers: guessersOf(state).length, hits: state.hits.length }] : [];
  },

  isPhaseOver(state: NapkinDrawState): boolean {
    return state.subPhase === 'end' && Date.now() - state.since >= END_MS;
  },

  nextPhase(state: NapkinDrawState): NapkinDrawState {
    return startTurn({ ...state, turn: state.turn + 1 });
  },

  isGameOver(state: NapkinDrawState): boolean {
    return state.turn >= state.schedule.length - 1;
  },

  getPhaseScores(state: NapkinDrawState): Record<string, number> {
    const points = (id: string) => {
      const team = teamOf(state, id);
      if (team !== null) return state.teamPoints[team];
      return id === now(state).drawerId ? state.drawerPoints : (state.hits.find((h) => h.id === id)?.points ?? 0);
    };
    return Object.fromEntries([...state.names.keys()].map((id) => [id, points(id)]));
  },

  getPublicState(state: NapkinDrawState): NapkinDrawPublicState {
    const drawing = state.subPhase !== 'teams';
    const { drawerId, team } = now(state);
    const solo = state.mode === 'individual';
    const total = phaseMs(state);
    return {
      subPhase: state.subPhase,
      mode: state.mode,
      turn: state.turn,
      totalTurns: state.schedule.length,
      teams: solo ? null : [
        { ids: state.teams[0], score: state.teamScores[0] },
        { ids: state.teams[1], score: state.teamScores[1] },
      ],
      scores: solo ? Object.fromEntries(state.scores) : null,
      drawerId: drawing ? drawerId : null,
      drawerName: drawing ? (state.names.get(drawerId) ?? null) : null,
      turnTeam: drawing ? team : null,
      category: state.word?.category.label ?? (state.mixed ? null : (state.choices[0]?.category.label ?? null)),
      mask: state.subPhase === 'drawing' ? maskOf(state) : null,
      word: state.subPhase === 'end' ? (state.word?.text ?? null) : null,
      hits: state.hits,
      guessers: guessersOf(state).length,
      wrong: state.wrong,
      drawerPoints: state.drawerPoints,
      teamPoints: solo ? null : state.subPhase === 'end' ? state.teamPoints : teamPointsNow(state),
      counted: countedPerTeam(state),
      skipped: state.skipped,
      timeLeftMs: state.subPhase === 'end' ? 0 : Math.max(0, total - (Date.now() - state.since)),
      totalTimeMs: total,
    };
  },

  getPrivateState(state: NapkinDrawState, playerId: string): NapkinDrawPrivateState {
    const draws = state.subPhase !== 'teams' && playerId === now(state).drawerId;
    return {
      words: draws && state.subPhase === 'choosing' ? state.choices.map((w) => ({ text: w.text, category: w.category.label })) : null,
      word: draws || got(state, playerId) ? (state.word?.text ?? null) : null,
      lastGuess: state.lastGuess.get(playerId) ?? null,
    };
  },

  getTVView(): TVViewType {
    return 'drawing';
  },

  getMobileController(state: NapkinDrawState, playerId: string): MobileControllerType {
    if (state.subPhase !== 'drawing') return 'waiting';
    return playerId === now(state).drawerId ? 'draw' : got(state, playerId) ? 'waiting' : 'text';
  },
};
