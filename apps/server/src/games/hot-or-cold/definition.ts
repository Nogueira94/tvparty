import type { Award, GameDefinition, MobileControllerType, PlayedItem, Player, TVViewType } from '@tv-party-games/shared';
import { shuffle } from '../text.js';
import { groupSchedule, soloSchedule } from '../napkin-draw/schedule.js';
import type { TeamIndex, Turn } from '../napkin-draw/schedule.js';
import { deal } from '../../content/deck.js';
import { scalesDeck } from './scales.js';
import type { Scale } from './scales.js';

/*
 * One person sees a secret point between two opposites and writes a clue that belongs there.
 * Everybody else drags a marker to where they think it is. It is about knowing each other, not facts.
 */

// ─── Types ───────────────────────────────────────────────────────────────────

export type HotOrColdMode = 'individual' | 'group';
export type HotOrColdSubPhase =
  | 'teams'      // who plays with whom, in teams only
  | 'clue'       // one person writes
  | 'guess'    // the others drag
  | 'reveal'; // the guesses, then the point

export interface Guess { id: string; value: number; points: number }

export interface HotOrColdPublicState {
  subPhase: HotOrColdSubPhase;
  mode: HotOrColdMode;
  turn: number; // from 0
  totalTurns: number;
  teams: [{ ids: string[]; score: number }, { ids: string[]; score: number }] | null; // group only
  giverId: string | null;
  giverName: string | null;
  cold: string;
  hot: string;
  clue: string | null;
  doneIds: string[];        // who has settled on a guess; where, nobody knows yet
  guessers: number;
  target: number | null;    // only in the reveal
  guesses: Guess[] | null;  // only in the reveal, coldest first
  giverPoints: number;
  teamPoints: [number, number] | null; // this turn, group only
  skipped: boolean;         // no clue came
  timeLeftMs: number;
  totalTimeMs: number;
}

export interface HotOrColdPrivateState {
  target: number | null; // only for whoever gives the clue
  canSwap: boolean;
  myGuess: number | null;
  done: boolean;
}

export type HotOrColdAction =
  | { type: 'clue'; data: { text: string } }
  | { type: 'swap'; data: unknown }
  | { type: 'guess'; data: { value: number; done: boolean } };


interface HotOrColdState {
  mode: HotOrColdMode;
  names: Map<string, string>;
  teams: [string[], string[]]; // empty when everybody plays for themselves
  teamScores: [number, number];
  schedule: Turn[];
  guessMs: number;
  deck: Scale[]; // the first one is on the table
  turn: number;
  subPhase: HotOrColdSubPhase;
  since: number;
  target: number;
  swapped: boolean;
  clue: string | null;
  guesses: Map<string, { value: number; done: boolean }>;
  points: Map<string, number>; // this turn
  teamPoints: [number, number];
  skipped: boolean;
  history: { target: number; values: Map<string, number> }[];
  offlineSince: Map<string, number>;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

export const TEAMS_MS = 7_000;
export const CLUE_MS = 45_000;
export const REVEAL_MS = 7_500;
export const GUESS_OPTIONS_MS = [20_000, 30_000, 45_000];
export const DEFAULT_GUESS_MS = 30_000;
/** A marker still being dragged when the time ends has this long to arrive. */
export const GRACE_MS = 600;
export const SWAP_MS = 8_000;
export const GROUP_MIN = 4;
export const MAX_CLUE = 40;
export const MOST = 300;
/** Further apart than this, on average, and they are no twins. */
const TWINS_MAX = 15;
const BULLSEYE = 2, REACH = 35;

/** Full marks right next to it, nothing from `REACH` on. */
export function pointsFor(value: number, target: number): number {
  const away = Math.abs(value - target);
  return away <= BULLSEYE ? MOST : Math.max(0, Math.round((MOST * (REACH - away)) / (REACH - BULLSEYE) / 10) * 10);
}

const now = (s: HotOrColdState): Turn => s.schedule[s.turn]!;
const isHere = (s: HotOrColdState, id: string) => !s.offlineSince.has(id);
const guessersOf = (s: HotOrColdState) => [...s.names.keys()].filter((id) => id !== now(s).drawerId);
const teamOf = (s: HotOrColdState, id: string): TeamIndex | null => (s.teams[0].includes(id) ? 0 : s.teams[1].includes(id) ? 1 : null);
const phaseMs = (s: HotOrColdState) => ({ teams: TEAMS_MS, clue: CLUE_MS, guess: s.guessMs, reveal: REVEAL_MS })[s.subPhase];
const mean = (list: number[]) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : 0);
const toTen = (n: number) => Math.round(n / 10) * 10;
const newTarget = () => 4 + Math.floor(Math.random() * 93);

function startTurn(s: HotOrColdState): HotOrColdState {
  const [used, ...rest] = s.deck;
  return {
    ...s, deck: [...rest, used!], subPhase: 'clue', since: Date.now(), target: newTarget(), swapped: false, clue: null,
    guesses: new Map(), points: new Map(), teamPoints: [0, 0], skipped: false,
  };
}

function reveal(s: HotOrColdState): HotOrColdState {
  const { drawerId } = now(s);
  // Somebody without signal who never guessed does not pull the average down
  const counted = guessersOf(s).filter((id) => isHere(s, id) || s.guesses.has(id));
  const points = new Map(counted.map((id) => [id, s.guesses.has(id) ? pointsFor(s.guesses.get(id)!.value, s.target) : 0]));
  const average = (ids: string[]) => toTen(mean(ids.map((id) => points.get(id)!)));
  const done: HotOrColdState = {
    ...s, subPhase: 'reveal', since: Date.now(),
    history: [...s.history, { target: s.target, values: new Map([...s.guesses].map(([id, g]) => [id, g.value])) }],
  };
  if (s.mode === 'group') {
    done.teamPoints = ([0, 1] as const).map((t) => average(counted.filter((id) => teamOf(s, id) === t))) as [number, number];
    done.teamScores = [s.teamScores[0] + done.teamPoints[0], s.teamScores[1] + done.teamPoints[1]];
  } else {
    points.set(drawerId, average(counted));
  }
  return { ...done, points };
}

const skip = (s: HotOrColdState): HotOrColdState => ({ ...s, subPhase: 'reveal', since: Date.now() - REVEAL_MS + 3_000, skipped: true });

/** Nobody left to wait for? */
function settle(s: HotOrColdState): HotOrColdState {
  return s.subPhase === 'guess' && s.guesses.size > 0 && guessersOf(s).every((id) => s.guesses.get(id)?.done || !isHere(s, id)) ? reveal(s) : s;
}

/** Somebody whose turn comes later goes now. In teams, only a team mate. */
function swapGiver(s: HotOrColdState): HotOrColdState {
  const { team } = now(s);
  const at = s.schedule.findIndex((t, i) => i > s.turn && t.team === team && isHere(s, t.drawerId));
  if (at < 0) return skip(s);
  const schedule = [...s.schedule];
  [schedule[s.turn], schedule[at]] = [schedule[at]!, schedule[s.turn]!];
  return startTurn({ ...s, schedule });
}

/** What may be said: a number would give the point away. */
export function readClue(raw: unknown): string | null {
  const text = typeof raw === 'string' ? raw.trim().replace(/\s+/g, ' ').slice(0, MAX_CLUE) : '';
  return text && !/[\d%]/.test(text) ? text : null;
}

// ─── Definition ──────────────────────────────────────────────────────────────

export const hotOrColdDefinition: GameDefinition<HotOrColdState, HotOrColdAction, HotOrColdPublicState, HotOrColdPrivateState> = {
  info: {
    id: 'hot-or-cold',
    name: 'Tá Quente, Tá Frio',
    description: 'Um dá a dica, a mesa toda tenta achar o ponto secreto entre dois opostos.',
    emoji: '🌡️',
    minPlayers: 3,
    maxPlayers: 20,
    estimatedMinutes: 10,
    totalRounds: 1,
    tags: ['opinions', 'talking', 'teams'],
    roundOptions: [1, 2, 3], // how many clues each person gives
  },

  refuse(players, settings) {
    return settings['hotOrColdMode'] === 'group' && players < GROUP_MIN ? `Em grupo, este jogo precisa de pelo menos ${GROUP_MIN} jogadores.` : null;
  },

  initialize(players: Player[], rounds: number, settings: Record<string, unknown> = {}, seen?: readonly string[]): HotOrColdState {
    const order = shuffle(players.map((p) => p.id));
    const mode: HotOrColdMode = settings['hotOrColdMode'] === 'group' && order.length >= GROUP_MIN ? 'group' : 'individual';
    const teams: [string[], string[]] = mode === 'group' ? [order.filter((_, i) => i % 2 === 0), order.filter((_, i) => i % 2 === 1)] : [[], []];
    const guessMs = settings['hotOrColdGuessMs'];
    const base: HotOrColdState = {
      mode, teams,
      names: new Map(players.map((p) => [p.id, p.name])),
      teamScores: [0, 0],
      schedule: mode === 'group' ? groupSchedule(teams, rounds, Math.random() < 0.5 ? 0 : 1) : soloSchedule(order, rounds),
      guessMs: typeof guessMs === 'number' && GUESS_OPTIONS_MS.includes(guessMs) ? guessMs : DEFAULT_GUESS_MS,
      deck: deal(scalesDeck, seen),
      turn: 0,
      subPhase: 'teams',
      since: Date.now(),
      target: 50,
      swapped: false,
      clue: null,
      guesses: new Map(),
      points: new Map(),
      teamPoints: [0, 0],
      skipped: false,
      history: [],
      offlineSince: new Map(),
    };
    return mode === 'group' ? base : startTurn(base);
  },

  handleAction(state: HotOrColdState, playerId: string, action: HotOrColdAction): HotOrColdState {
    const data = action.data as { text?: unknown; value?: unknown; done?: unknown } | null;
    if (state.subPhase === 'clue' && playerId === now(state).drawerId) {
      if (action.type === 'swap' && !state.swapped) return { ...startTurn(state), since: state.since, swapped: true };
      const clue = action.type === 'clue' ? readClue(data?.text) : null;
      return clue ? { ...state, clue, subPhase: 'guess', since: Date.now() } : state;
    }
    if (state.subPhase !== 'guess' || action.type !== 'guess' || playerId === now(state).drawerId || !state.names.has(playerId)) return state;
    if (typeof data?.value !== 'number' || !Number.isFinite(data.value)) return state;
    const value = Math.max(0, Math.min(100, Math.round(data.value)));
    return settle({ ...state, guesses: new Map(state.guesses).set(playerId, { value, done: data.done === true }) });
  },

  setActivePlayers(state: HotOrColdState, activeIds: string[]): HotOrColdState {
    const offlineSince = new Map<string, number>();
    for (const id of state.names.keys()) if (!activeIds.includes(id)) offlineSince.set(id, state.offlineSince.get(id) ?? Date.now());
    return settle({ ...state, offlineSince });
  },

  tick(state: HotOrColdState): HotOrColdState {
    const elapsed = Date.now() - state.since;
    switch (state.subPhase) {
      case 'teams': return elapsed >= TEAMS_MS ? startTurn(state) : state;
      case 'clue': {
        if (Date.now() - (state.offlineSince.get(now(state).drawerId) ?? Infinity) >= SWAP_MS) return swapGiver(state);
        return elapsed >= CLUE_MS + GRACE_MS ? skip(state) : state;
      }
      case 'guess': return elapsed >= state.guessMs + GRACE_MS ? reveal(state) : state;
      default: return state;
    }
  },

  getPlayed(state: HotOrColdState): PlayedItem[] {
    // The one on the table is at the bottom of the pile
    return state.subPhase === 'teams' ? [] : [{ key: scalesDeck.key(state.deck[state.deck.length - 1]!), answers: 0, hits: 0 }];
  },

  isPhaseOver(state: HotOrColdState): boolean {
    return state.subPhase === 'reveal' && Date.now() - state.since >= REVEAL_MS;
  },

  nextPhase(state: HotOrColdState): HotOrColdState {
    return startTurn({ ...state, turn: state.turn + 1 });
  },

  isGameOver(state: HotOrColdState): boolean {
    return state.turn >= state.schedule.length - 1;
  },

  getPhaseScores(state: HotOrColdState): Record<string, number> {
    return Object.fromEntries([...state.names.keys()].map((id) => {
      const team = teamOf(state, id);
      return [id, team !== null ? state.teamPoints[team] : (state.points.get(id) ?? 0)];
    }));
  },

  getAwards(state: HotOrColdState): Award[] {
    const ids = [...state.names.keys()];
    const list: Award[] = [];
    const degrees = (n: number) => `${Math.round(n)} ${Math.round(n) === 1 ? 'grau' : 'graus'}`;

    let twins: { ids: string[]; gap: number } | null = null;
    const pairs = ids.flatMap((a, i) => ids.slice(i + 1).map((b) => ({ a, b, both: state.history.filter((h) => h.values.has(a) && h.values.has(b)) })));
    // Once can be luck, when anybody has done it twice
    const enough = Math.max(1, Math.min(2, Math.max(0, ...pairs.map((p) => p.both.length))));
    for (const { a, b, both } of pairs) {
      if (both.length < enough) continue;
      const gap = mean(both.map((h) => Math.abs(h.values.get(a)! - h.values.get(b)!)));
      if (!twins || gap < twins.gap) twins = { ids: [a, b], gap };
    }
    if (twins && twins.gap <= TWINS_MAX && ids.length > 2) list.push({ title: 'Alma Gêmea', detail: `Só ${degrees(twins.gap)} de diferença`, ids: twins.ids });

    let rebel: { id: string; gap: number } | null = null;
    for (const id of ids) {
      const gaps = state.history.filter((h) => h.values.has(id) && h.values.size > 2)
        .map((h) => Math.abs(h.values.get(id)! - mean([...h.values].filter(([o]) => o !== id).map(([, v]) => v))));
      const gap = mean(gaps);
      if (gaps.length && (!rebel || gap > rebel.gap)) rebel = { id, gap };
    }
    if (rebel && rebel.gap >= 1) list.push({ title: 'Do Contra', detail: `A ${degrees(rebel.gap)} do resto da mesa`, ids: [rebel.id] });

    const hits = (id: string) => state.history.filter((h) => h.values.has(id) && Math.abs(h.values.get(id)! - h.target) <= BULLSEYE).length;
    const best = Math.max(0, ...ids.map(hits));
    if (best) list.push({ title: 'Na Mosca', detail: best === 1 ? 'Cravou o ponto' : `Cravou ${best} vezes`, ids: ids.filter((id) => hits(id) === best) });
    return list;
  },

  getPublicState(state: HotOrColdState): HotOrColdPublicState {
    const playing = state.subPhase !== 'teams', shown = state.subPhase === 'reveal' && !state.skipped;
    const { drawerId } = now(state);
    const [cold, hot] = state.deck[state.deck.length - 1]!; // the one on the table goes to the bottom of the pile
    const total = phaseMs(state), solo = state.mode === 'individual';
    return {
      subPhase: state.subPhase,
      mode: state.mode,
      turn: state.turn,
      totalTurns: state.schedule.length,
      teams: solo ? null : [
        { ids: state.teams[0], score: state.teamScores[0] },
        { ids: state.teams[1], score: state.teamScores[1] },
      ],
      giverId: playing ? drawerId : null,
      giverName: playing ? (state.names.get(drawerId) ?? null) : null,
      cold: playing ? cold : '',
      hot: playing ? hot : '',
      clue: state.clue,
      doneIds: [...state.guesses].filter(([, g]) => g.done).map(([id]) => id),
      guessers: guessersOf(state).length,
      target: shown ? state.target : null,
      guesses: shown ? [...state.guesses].map(([id, g]) => ({ id, value: g.value, points: state.points.get(id) ?? 0 })).sort((a, b) => a.value - b.value) : null,
      giverPoints: shown ? (state.points.get(drawerId) ?? 0) : 0,
      teamPoints: solo ? null : state.teamPoints,
      skipped: state.skipped,
      timeLeftMs: state.subPhase === 'reveal' ? 0 : Math.max(0, total - (Date.now() - state.since)),
      totalTimeMs: total,
    };
  },

  getPrivateState(state: HotOrColdState, playerId: string): HotOrColdPrivateState {
    const gives = state.subPhase !== 'teams' && playerId === now(state).drawerId;
    const mine = state.guesses.get(playerId);
    return { target: gives ? state.target : null, canSwap: gives && state.subPhase === 'clue' && !state.swapped, myGuess: mine?.value ?? null, done: mine?.done ?? false };
  },

  getTVView(state: HotOrColdState): TVViewType {
    return state.subPhase === 'reveal' ? 'reveal' : 'custom';
  },

  getMobileController(state: HotOrColdState, playerId: string): MobileControllerType {
    if (state.subPhase === 'clue') return playerId === now(state).drawerId ? 'text' : 'waiting';
    return state.subPhase === 'guess' && playerId !== now(state).drawerId ? 'custom' : 'waiting';
  },
};
