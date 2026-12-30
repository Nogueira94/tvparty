import type { Player, GameDefinition, MobileControllerType, PlayedItem, TVViewType } from '@tv-party-games/shared';
import { shuffle } from '../text.js';
import { groupSchedule, soloSchedule } from './schedule.js';
import type { Pair, TeamIndex } from './schedule.js';
import { deal, itemsOf } from '../../content/deck.js';
import { cluesDeck } from './words.js';

/*
 * Played out loud, in pairs. One of the two sits with their back to the TV, which shows the word to
 * everyone else. The clue giver says as many one-word clues as they like and is the judge: right or skip.
 */

// ─── Types ───────────────────────────────────────────────────────────────────

export type { TeamIndex };
export type ThreeCluesMode = 'group' | 'individual';

export type ThreeCluesSubPhase =
  | 'teams'     // who plays with whom
  | 'prepare'  // the pair takes its places; the word is not out yet
  | 'live'   // words against the clock
  | 'turn_over';  // what they got

export interface PlayedWord {
  word: string;
  result: 'right' | 'skipped' | 'time';
  points: number;
}

export interface ThreeCluesPublicState {
  subPhase: ThreeCluesSubPhase;
  mode: ThreeCluesMode;
  turn: number; // from 0
  totalTurns: number;
  teams: [{ ids: string[]; score: number }, { ids: string[]; score: number }] | null; // group only
  scores: Record<string, number> | null; // individual only
  pairs: [giverId: string, guesserId: string][] | null; // individual only: who plays when
  turnTeam: TeamIndex | null;
  giverId: string | null;
  giverName: string | null;
  guesserId: string | null;
  guesserName: string | null;
  judgeId: string | null;  // holds the buttons: the giver, or somebody else while their phone is out
  word: string | null;     // only while it counts. The guesser's phone never draws it
  wordNo: number;          // tells a late or double tap from a new one
  wordMs: number;          // how long this word has been out
  goal: number;            // words to get
  right: number;
  skipsLeft: number;
  totalSkips: number;
  turnMs: number;
  log: PlayedWord[];       // this turn
  bonus: number;           // for the seconds left when the goal was met
  turnPoints: number;
  canUndo: boolean;
  canSwap: boolean;
  skipped: boolean;        // nobody was there to give clues
  timeLeftMs: number;
  totalTimeMs: number;
}

export interface ThreeCluesPrivateState {
  team: TeamIndex | null;
  part: 'giver' | 'chair' | 'judge' | 'team' | 'rival' | 'audience' | null;
}

export type ThreeCluesAction =
  | { type: 'begin'; data?: unknown }
  | { type: 'swap_guesser'; data?: unknown }
  | { type: 'correct' | 'skip' | 'undo'; data: { wordNo: number } };

interface ThreeCluesState {
  mode: ThreeCluesMode;
  names: Map<string, string>;
  teams: [string[], string[]]; // empty when everybody plays for themselves
  teamScores: [number, number];
  scores: Map<string, number>;
  schedule: Pair[];
  turnMs: number;
  goal: number;
  totalSkips: number;
  turn: number;
  deck: string[];
  subPhase: ThreeCluesSubPhase;
  since: number;
  judgeId: string | null;
  word: string | null;
  wordNo: number;
  wordSince: number;
  skipsLeft: number;
  log: PlayedWord[];
  bonus: number;
  before: { word: string; wordSince: number; skipsLeft: number } | null; // what undo brings back
  swapFrom: number; // the last turn a guesser was traded with
  skipped: boolean;
  offlineSince: Map<string, number>;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

export const TEAMS_MS = 9_000;
export const PREPARE_MS = 60_000;
export const END_MS = 6_000;
export const TURN_OPTIONS_MS = [45_000, 60_000, 90_000];
export const WORD_OPTIONS = [5, 10, 15];
export const SKIP_OPTIONS = [1, 3, 5];
export const DEFAULTS = { turnMs: 60_000, words: 10, skips: 3 };
/** A word is worth the most when it comes out and settles at the least after FADE_MS. */
export const MOST = 300;
export const LEAST = 100;
export const FADE_MS = 15_000;
export const BONUS_PER_S = 20;
/** Phones sleep while people play out loud: whoever is called has this long to wake theirs. */
export const CALL_MS = 20_000;
/** In the middle of a turn somebody else must be able to press the buttons soon. */
export const HANDOVER_MS = 6_000;

export const worth = (ms: number) => Math.round((MOST - (MOST - LEAST) * Math.min(1, Math.max(0, ms) / FADE_MS)) / 10) * 10;

const pairOf = (s: ThreeCluesState): Pair | null => (s.subPhase === 'teams' ? null : s.schedule[s.turn] ?? null);
const teamOf = (s: ThreeCluesState, id: string): TeamIndex | null => (s.teams[0].includes(id) ? 0 : s.teams[1].includes(id) ? 1 : null);
const isHere = (s: ThreeCluesState, id: string) => !s.offlineSince.has(id);
const rightIn = (s: ThreeCluesState) => s.log.filter((w) => w.result === 'right').length;
const earned = (s: ThreeCluesState) => s.log.reduce((sum, w) => sum + w.points, s.bonus);
const phaseMs = (s: ThreeCluesState) => ({ teams: TEAMS_MS, prepare: PREPARE_MS, live: s.turnMs, turn_over: END_MS })[s.subPhase];
const allowed = (list: number[], wanted: unknown, otherwise: number) => (typeof wanted === 'number' && list.includes(wanted) ? wanted : otherwise);

/** The next team mate after `from`, going round the table. */
function following(team: string[], from: string, fits: (id: string) => boolean): string | null {
  const at = team.indexOf(from);
  for (let k = 1; k <= team.length; k++) {
    const id = team[(at + k + team.length) % team.length]!;
    if (id !== from && fits(id)) return id;
  }
  return null;
}

function seat(s: ThreeCluesState, pair: Partial<Pair>): ThreeCluesState {
  const schedule = [...s.schedule];
  schedule[s.turn] = { ...schedule[s.turn]!, ...pair };
  return { ...s, schedule, judgeId: schedule[s.turn]!.giverId };
}

function startTurn(s: ThreeCluesState): ThreeCluesState {
  return seat({
    ...s, subPhase: 'prepare', since: Date.now(), word: null, log: [], bonus: 0, before: null,
    skipsLeft: s.totalSkips, swapFrom: s.turn, skipped: false,
  }, {});
}

/** Later turns whose guesser could come now, so that everybody still plays equally often. */
function trades(s: ThreeCluesState): number[] {
  const now = s.schedule[s.turn]!;
  const later = s.schedule.map((_, i) => i).filter((i) => {
    const p = s.schedule[i]!;
    return i > s.turn && p.guesserId !== now.giverId && p.giverId !== now.guesserId && p.guesserId !== now.guesserId;
  });
  return [...later.filter((i) => i > s.swapFrom), ...later.filter((i) => i <= s.swapFrom)];
}

function swapGuesser(s: ThreeCluesState): ThreeCluesState {
  const now = pairOf(s)!;
  if (now.team !== null) {
    const mate = following(s.teams[now.team], now.guesserId, (id) => id !== now.giverId);
    return mate ? seat(s, { guesserId: mate }) : s;
  }
  const at = trades(s)[0];
  if (at !== undefined) {
    const schedule = [...s.schedule];
    schedule[at] = { ...schedule[at]!, guesserId: now.guesserId };
    return seat({ ...s, schedule, swapFrom: at }, { guesserId: s.schedule[at]!.guesserId });
  }
  // Nobody left to trade with. If the guesser is gone, better an extra turn for somebody than none for the giver
  if (isHere(s, now.guesserId)) return s;
  const guest = following([...s.names.keys()], now.guesserId, (id) => id !== now.giverId && isHere(s, id));
  return guest ? seat(s, { guesserId: guest }) : s;
}

function draw(s: ThreeCluesState): ThreeCluesState {
  // A long night can go through every word: shuffle again, without the one just played
  const deck = s.deck.length ? s.deck : shuffle(itemsOf(cluesDeck).filter((w) => w !== s.word));
  return { ...s, word: deck[0]!, deck: deck.slice(1), wordNo: s.wordNo + 1, wordSince: Date.now() };
}

const begin = (s: ThreeCluesState): ThreeCluesState => ({ ...draw(s), subPhase: 'live', since: Date.now() });

function finishTurn(s: ThreeCluesState, skipped = false): ThreeCluesState {
  const { giverId, guesserId, team } = pairOf(s)!;
  const log: PlayedWord[] = s.word ? [...s.log, { word: s.word, result: 'time', points: 0 }] : s.log;
  const done: ThreeCluesState = { ...s, subPhase: 'turn_over', since: Date.now(), word: null, before: null, log, skipped };
  if (team !== null) {
    done.teamScores = [...s.teamScores];
    done.teamScores[team] += earned(done);
  } else {
    done.scores = new Map(s.scores);
    for (const id of [giverId, guesserId]) done.scores.set(id, (s.scores.get(id) ?? 0) + earned(done));
  }
  return done;
}

/** Who can press the buttons while the giver's phone is out: a team mate if possible, never the guesser. */
function standIn(s: ThreeCluesState): string | null {
  const { giverId, guesserId, team } = pairOf(s)!;
  const fits = (id: string) => id !== guesserId && isHere(s, id);
  return (team !== null ? following(s.teams[team], giverId, fits) : null) ?? following([...s.names.keys()], giverId, fits);
}

// ─── Definition ──────────────────────────────────────────────────────────────

export const threeCluesDefinition: GameDefinition<
  ThreeCluesState,
  ThreeCluesAction,
  ThreeCluesPublicState,
  ThreeCluesPrivateState
> = {
  info: {
    id: 'three-clues',
    name: '3 Pistas',
    description: 'Em duplas: um dá as pistas, o outro adivinha de costas para a TV, contra o relógio.',
    emoji: '💬',
    minPlayers: 4,
    maxPlayers: 20,
    evenPlayers: true,
    estimatedMinutes: 10,
    totalRounds: 2,
    tags: ['teams', 'pairs', 'words'],
    roundOptions: [1, 2, 3], // how many times each person plays
  },

  initialize(players: Player[], rounds: number, settings: Record<string, unknown> = {}, seen?: readonly string[]): ThreeCluesState {
    const order = shuffle(players.map((p) => p.id));
    const mode: ThreeCluesMode = settings['cluesMode'] === 'individual' ? 'individual' : 'group';
    const teams: [string[], string[]] = mode === 'group' ? [order.filter((_, i) => i % 2 === 0), order.filter((_, i) => i % 2 === 1)] : [[], []];
    const totalSkips = allowed(SKIP_OPTIONS, settings['cluesSkips'], DEFAULTS.skips);
    return {
      mode,
      names: new Map(players.map((p) => [p.id, p.name])),
      teams,
      teamScores: [0, 0],
      scores: new Map(players.map((p) => [p.id, 0])),
      schedule: mode === 'group' ? groupSchedule(teams, rounds, Math.random() < 0.5 ? 0 : 1) : soloSchedule(order, rounds),
      turnMs: allowed(TURN_OPTIONS_MS, settings['cluesTurnMs'], DEFAULTS.turnMs),
      goal: allowed(WORD_OPTIONS, settings['cluesWords'], DEFAULTS.words),
      totalSkips,
      turn: 0,
      deck: deal(cluesDeck, seen),
      subPhase: 'teams',
      since: Date.now(),
      judgeId: null,
      word: null,
      wordNo: 0,
      wordSince: 0,
      skipsLeft: totalSkips,
      log: [],
      bonus: 0,
      before: null,
      swapFrom: 0,
      skipped: false,
      offlineSince: new Map(),
    };
  },

  handleAction(state: ThreeCluesState, playerId: string, action: ThreeCluesAction): ThreeCluesState {
    if (playerId !== state.judgeId) return state;

    if (state.subPhase === 'prepare') {
      if (action.type === 'begin') return begin(state);
      return action.type === 'swap_guesser' ? swapGuesser(state) : state;
    }

    if (state.subPhase !== 'live' || !state.word) return state;
    if (Date.now() - state.since >= state.turnMs) return state; // too late, the next tick ends the turn
    if ((action.data as { wordNo?: unknown } | undefined)?.wordNo !== state.wordNo) return state;

    const { word, wordSince, skipsLeft } = state;
    const before = { word, wordSince, skipsLeft };
    switch (action.type) {
      case 'correct': {
        const next = { ...state, before, log: [...state.log, { word, result: 'right' as const, points: worth(Date.now() - wordSince) }] };
        if (rightIn(next) < state.goal) return draw(next);
        const left = state.turnMs - (Date.now() - state.since);
        return finishTurn({ ...next, word: null, bonus: Math.floor(left / 1000) * BONUS_PER_S });
      }
      case 'skip':
        return skipsLeft > 0
          ? draw({ ...state, before, skipsLeft: skipsLeft - 1, log: [...state.log, { word, result: 'skipped', points: 0 }] })
          : state;
      case 'undo':
        // The new word goes back to the top of the pile
        return state.before
          ? { ...state, ...state.before, deck: [word, ...state.deck], wordNo: state.wordNo + 1, log: state.log.slice(0, -1), before: null }
          : state;
      default:
        return state;
    }
  },

  setActivePlayers(state: ThreeCluesState, activeIds: string[]): ThreeCluesState {
    const offlineSince = new Map<string, number>();
    for (const id of state.names.keys()) if (!activeIds.includes(id)) offlineSince.set(id, state.offlineSince.get(id) ?? Date.now());
    return { ...state, offlineSince };
  },

  tick(state: ThreeCluesState): ThreeCluesState {
    const elapsed = Date.now() - state.since;
    if (state.subPhase === 'teams') return elapsed >= TEAMS_MS ? startTurn(state) : state;
    const pair = pairOf(state);
    if (!pair) return state;
    const { giverId, guesserId, team } = pair;

    if (state.subPhase === 'prepare') {
      if (isHere(state, giverId)) return elapsed >= PREPARE_MS ? begin(state) : state;
      if (elapsed >= CALL_MS) {
        const again = { ...state, since: Date.now() };
        if (isHere(state, guesserId)) return seat(again, { giverId: guesserId, guesserId: giverId });
        const mate = team !== null ? following(state.teams[team], giverId, (id) => isHere(state, id)) : null;
        if (mate) return seat(again, { giverId: mate });
      }
      return elapsed >= PREPARE_MS ? finishTurn(state, true) : state;
    }

    if (state.subPhase === 'live') {
      if (elapsed >= state.turnMs) return finishTurn(state);
      if (isHere(state, giverId)) return state.judgeId === giverId ? state : { ...state, judgeId: giverId };
      const judge = state.judgeId!;
      if (Date.now() - (state.offlineSince.get(judge) ?? Infinity) >= HANDOVER_MS) {
        const judgeId = standIn(state);
        if (judgeId) return { ...state, judgeId };
      }
    }
    return state;
  },

  getPlayed(state: ThreeCluesState): PlayedItem[] {
    const done = state.log.map((w) => ({ key: w.word, answers: 1, hits: w.result === 'right' ? 1 : 0 }));
    return state.word ? [...done, { key: state.word, answers: 0, hits: 0 }] : done;
  },

  isPhaseOver(state: ThreeCluesState): boolean {
    return state.subPhase === 'turn_over' && Date.now() - state.since >= END_MS;
  },

  nextPhase(state: ThreeCluesState): ThreeCluesState {
    return startTurn({ ...state, turn: state.turn + 1 });
  },

  isGameOver(state: ThreeCluesState): boolean {
    return state.turn >= state.schedule.length - 1;
  },

  getPhaseScores(state: ThreeCluesState): Record<string, number> {
    const pair = pairOf(state);
    const points = earned(state);
    const mine = (id: string) => (pair?.team != null ? teamOf(state, id) === pair.team : id === pair?.giverId || id === pair?.guesserId);
    return Object.fromEntries([...state.names.keys()].map((id) => [id, mine(id) ? points : 0]));
  },

  getPublicState(state: ThreeCluesState): ThreeCluesPublicState {
    const name = (id: string | undefined) => (id ? (state.names.get(id) ?? null) : null);
    const pair = pairOf(state);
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
      pairs: solo ? state.schedule.map((p) => [p.giverId, p.guesserId]) : null,
      turnTeam: pair?.team ?? null,
      giverId: pair?.giverId ?? null,
      giverName: name(pair?.giverId),
      guesserId: pair?.guesserId ?? null,
      guesserName: name(pair?.guesserId),
      judgeId: pair ? state.judgeId : null,
      word: state.word,
      wordNo: state.wordNo,
      wordMs: state.word ? Date.now() - state.wordSince : 0,
      goal: state.goal,
      right: rightIn(state),
      skipsLeft: state.skipsLeft,
      totalSkips: state.totalSkips,
      turnMs: state.turnMs,
      log: state.log,
      bonus: state.bonus,
      turnPoints: earned(state),
      canUndo: state.before !== null,
      canSwap: state.subPhase === 'prepare' && swapGuesser(state) !== state,
      skipped: state.skipped,
      timeLeftMs: state.subPhase === 'turn_over' ? 0 : Math.max(0, total - (Date.now() - state.since)),
      totalTimeMs: total,
    };
  },

  getPrivateState(state: ThreeCluesState, playerId: string): ThreeCluesPrivateState {
    const team = teamOf(state, playerId);
    const pair = pairOf(state);
    const part = !pair || !state.names.has(playerId) ? null
      : playerId === pair.giverId ? 'giver'
      : playerId === pair.guesserId ? 'chair'
      : state.subPhase === 'live' && playerId === state.judgeId ? 'judge'
      : pair.team === null ? 'audience'
      : team === pair.team ? 'team' : 'rival';
    return { team, part };
  },

  getTVView(_state: ThreeCluesState): TVViewType {
    return 'custom';
  },

  getMobileController(state: ThreeCluesState, playerId: string): MobileControllerType {
    return playerId === state.judgeId && (state.subPhase === 'prepare' || state.subPhase === 'live') ? 'button' : 'waiting';
  },
};
