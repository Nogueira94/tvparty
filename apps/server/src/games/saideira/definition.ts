import type { Award, GameDefinition, MobileControllerType, Player, TVViewType } from '@tv-party-games/shared';
import { shuffle } from '../text.js';
import { isRanked, judge, KINDS, limitFor, make } from './challenges.js';
import type { Challenge, Kind } from './challenges.js';

/*
 * Tasks of a few seconds, everybody at once, faster and faster. Whoever fails or comes last loses a
 * beer; the last one with a beer in hand takes the round.
 */

// ─── Types ───────────────────────────────────────────────────────────────────

export type SaideiraMode = 'individual' | 'grupo';
export type SaideiraSubPhase =
  | 'times'    // who plays with whom, in teams only
  | 'ordem'    // the TV shouts what to do
  | 'valendo'  // everybody does it
  | 'placar'   // who lost a beer
  | 'fim';     // who is left standing

type TeamIndex = 0 | 1;

export interface Verdict {
  losers: string[];
  out: string[];                      // lost their last one now
  back: string[];                     // pests whose napkin worked
  best: { id: string; ms: number } | null;
  forgiven: boolean;                  // everybody failed: nobody pays
}

export interface SaideiraPublicState {
  subPhase: SaideiraSubPhase;
  mode: SaideiraMode;
  round: number; // from 1
  totalRounds: number;
  no: number;    // task of this round, from 1
  kind: Kind | null;
  fresh: boolean;               // first time tonight: worth a longer explanation
  challenge: Challenge | null;  // only while it runs and after
  maxLives: number;
  lives: Record<string, number> | null;                                                          // individual only
  teams: [{ ids: string[]; score: number }, { ids: string[]; score: number }] | null;            // group only
  pools: [number, number] | null; // beers left on each side
  poolMax: [number, number] | null;
  doneIds: string[];
  thrown: { from: string; to: string }[];
  verdict: Verdict | null;
  champions: string[];          // at the end of the round; both teams' names stay out of it
  wonBy: TeamIndex | null;
  points: Record<string, number>; // this round, individual
  timeLeftMs: number;
  totalTimeMs: number;
}

export interface SaideiraPrivateState {
  napkinFrom: string | null; // somebody threw one at my screen
  canThrow: boolean;
  aim: string | null;
  result: boolean | null;    // did I get the task right
}

export type SaideiraAction =
  | { type: 'done'; data: { no: number; ms: number; value: unknown } }
  | { type: 'throw'; data: { targetId: string } };

interface Result { ok: boolean; rank: number; ms: number }

interface SaideiraState {
  mode: SaideiraMode;
  names: Map<string, string>;
  teams: [string[], string[]];
  teamScores: [number, number];
  maxLives: number;
  round: number;
  totalRounds: number;
  no: number;
  subPhase: SaideiraSubPhase;
  since: number;
  bag: Kind[];
  seen: Kind[];
  fresh: boolean;
  challenge: Challenge;
  results: Map<string, Result>;
  lives: Map<string, number>;
  pools: [number, number];
  throws: Map<string, string>; // pest → target
  spent: Set<string>;          // threw this round already
  verdict: Verdict | null;
  champions: string[];
  wonBy: TeamIndex | null;
  points: Map<string, number>;
  tally: { best: Map<string, number>; lost: Map<string, number>; hits: Map<string, number> };
  offline: Set<string>;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

export const TIMES_MS = 6_000;
export const VERDICT_MS = 3_400;
export const END_MS = 4_000;
/** Phones answer when their own clock runs out; the network takes a little longer. */
export const GRACE_MS = 900;
/** How far a phone's stopwatch may be from the server's. */
export const TRUST_MS = 1_000;
export const LIVES_OPTIONS = [2, 3, 5];
export const DEFAULT_LIVES = 3;
export const GROUP_MIN = 4;
export const MAX_TASKS = 30;
export const POINTS = { survive: 50, best: 30, champion: 300, team: 100 };

export const orderMs = (no: number, fresh: boolean) => (fresh ? 3_600 : Math.max(1_700, 2_500 - no * 60));

const teamOf = (s: SaideiraState, id: string): TeamIndex => (s.teams[0].includes(id) ? 0 : 1);
const standing = (s: SaideiraState) => (s.mode === 'grupo' ? [...s.names.keys()] : [...s.names.keys()].filter((id) => s.lives.get(id)! > 0));
const limitOf = (s: SaideiraState) => limitFor(s.challenge.kind, s.no);
const phaseMs = (s: SaideiraState) => ({ times: TIMES_MS, ordem: orderMs(s.no, s.fresh), valendo: limitOf(s), placar: VERDICT_MS, fim: END_MS })[s.subPhase];
const bump = (m: Map<string, number>, id: string, by = 1) => new Map(m).set(id, (m.get(id) ?? 0) + by);
const poolMax = (s: SaideiraState) => [s.teams[0].length * s.maxLives, s.teams[1].length * s.maxLives] as [number, number];
/** With two left there is nobody to share the blame: the final is clean. */
const napkinsFly = (s: SaideiraState) => s.mode === 'individual' && standing(s).length > 2;
const canThrow = (s: SaideiraState, id: string) =>
  napkinsFly(s) && s.lives.get(id) === 0 && !s.spent.has(id) && (s.subPhase === 'ordem' || s.subPhase === 'placar');

function nextTask(s: SaideiraState): SaideiraState {
  const [kind, ...bag] = s.bag.length ? s.bag : shuffle(KINDS);
  const no = s.no + 1;
  return {
    ...s, no, bag, fresh: !s.seen.includes(kind!), seen: [...new Set([...s.seen, kind!])],
    challenge: make(kind!, no), results: new Map(), verdict: null, subPhase: 'ordem', since: Date.now(),
  };
}

function startRound(s: SaideiraState): SaideiraState {
  const fresh: SaideiraState = {
    ...s, no: 0, lives: new Map([...s.names.keys()].map((id) => [id, s.maxLives])), throws: new Map(), spent: new Set(),
    champions: [], wonBy: null, points: new Map([...s.names.keys()].map((id) => [id, 0])),
  };
  return nextTask({ ...fresh, pools: poolMax(fresh) });
}

function begin(s: SaideiraState): SaideiraState {
  // A napkin aimed at somebody who left, or thrown when only two are left, comes back to the hand
  const fly = napkinsFly(s) ? [...s.throws].filter(([, to]) => s.lives.get(to)! > 0 && !s.offline.has(to)) : [];
  return { ...s, subPhase: 'valendo', since: Date.now(), throws: new Map(fly), spent: new Set([...s.spent, ...fly.map(([from]) => from)]) };
}

function resolve(s: SaideiraState): SaideiraState {
  const alive = standing(s), ranked = isRanked(s.challenge);
  const right = alive.filter((id) => s.results.get(id)?.ok).sort((a, b) => s.results.get(a)!.rank - s.results.get(b)!.rank);
  const forgiven = right.length === 0;
  const losers = forgiven ? [] : alive.filter((id) => !right.includes(id));
  if (ranked && !forgiven) {
    const quota = Math.ceil(alive.length / 4);
    // The last of those who got it right, but never the only one
    for (let i = right.length - 1; i > 0 && losers.length < quota; i--) losers.push(right[i]!);
  }
  const best = ranked && right.length && alive.length > 1 ? { id: right[0]!, ms: s.results.get(right[0]!)!.ms } : null;
  const next: SaideiraState = { ...s, subPhase: 'placar', since: Date.now(), throws: new Map() };
  const tally = { ...s.tally };
  if (best) tally.best = bump(tally.best, best.id);
  for (const id of losers) tally.lost = bump(tally.lost, id);

  if (s.mode === 'grupo') {
    const lost = ([0, 1] as const).map((t) => losers.filter((id) => teamOf(s, id) === t).length);
    next.pools = [Math.max(0, s.pools[0] - lost[0]!), Math.max(0, s.pools[1] - lost[1]!)];
    if (!next.pools[0] && !next.pools[1]) {
      // Both dry at once: whoever was better off wins; equals get one more each
      const spare = [s.pools[0] - lost[0]!, s.pools[1] - lost[1]!] as const;
      next.pools = spare[0] === spare[1] ? [1, 1] : spare[0] > spare[1] ? [1, 0] : [0, 1];
    }
    return { ...next, tally, verdict: { losers, out: [], back: [], best, forgiven } };
  }

  const lives = new Map(s.lives), points = new Map(s.points);
  for (const id of losers) lives.set(id, lives.get(id)! - 1);
  for (const id of alive) if (!losers.includes(id) && !forgiven) points.set(id, points.get(id)! + POINTS.survive + (best?.id === id ? POINTS.best : 0));
  const back = [...s.throws].filter(([, to]) => losers.includes(to)).map(([from]) => from);
  for (const id of back) { lives.set(id, 1); tally.hits = bump(tally.hits, id); }
  return { ...next, lives, points, tally, verdict: { losers, out: losers.filter((id) => !lives.get(id)), back, best, forgiven } };
}

function endRound(s: SaideiraState): SaideiraState | null {
  const tired = s.no >= MAX_TASKS;
  if (s.mode === 'grupo') {
    if (s.pools[0] && s.pools[1] && !tired) return null;
    const wonBy = s.pools[0] === s.pools[1] ? null : s.pools[0] > s.pools[1] ? 0 : 1;
    const won = (t: TeamIndex) => (wonBy === null || wonBy === t ? POINTS.team : 0);
    return { ...s, subPhase: 'fim', since: Date.now(), wonBy, teamScores: [s.teamScores[0] + won(0), s.teamScores[1] + won(1)] };
  }
  const alive = standing(s);
  if (alive.length > 1 && !tired) return null;
  const most = Math.max(...alive.map((id) => s.lives.get(id)!));
  const champions = alive.filter((id) => s.lives.get(id) === most);
  const points = new Map(s.points);
  for (const id of champions) points.set(id, points.get(id)! + POINTS.champion);
  return { ...s, subPhase: 'fim', since: Date.now(), champions, points };
}

/** Everybody who can has answered: no need to wait for the clock. */
const settled = (s: SaideiraState) => standing(s).every((id) => s.results.has(id) || s.offline.has(id));

// ─── Definition ──────────────────────────────────────────────────────────────

export const saideiraDefinition: GameDefinition<SaideiraState, SaideiraAction, SaideiraPublicState, SaideiraPrivateState> = {
  info: {
    id: 'saideira',
    name: 'Saideira',
    description: 'Desafios de poucos segundos no celular. Quem erra ou fica por último perde um chope.',
    emoji: '🍻',
    minPlayers: 2,
    maxPlayers: 20,
    estimatedMinutes: 5,
    totalRounds: 3,
    tags: ['velocidade', 'reflexo', 'times'],
    roundOptions: [1, 3, 5],
  },
  pollMs: 100,

  refuse(players, settings) {
    return settings['saideiraMode'] === 'grupo' && players < GROUP_MIN ? `Em grupo, este jogo precisa de pelo menos ${GROUP_MIN} jogadores.` : null;
  },

  initialize(players: Player[], rounds: number, settings: Record<string, unknown> = {}): SaideiraState {
    const order = shuffle(players.map((p) => p.id));
    const mode: SaideiraMode = settings['saideiraMode'] === 'grupo' && order.length >= GROUP_MIN ? 'grupo' : 'individual';
    const lives = settings['saideiraLives'];
    const base: SaideiraState = {
      mode,
      names: new Map(players.map((p) => [p.id, p.name])),
      teams: mode === 'grupo' ? [order.filter((_, i) => i % 2 === 0), order.filter((_, i) => i % 2 === 1)] : [[], []],
      teamScores: [0, 0],
      maxLives: typeof lives === 'number' && LIVES_OPTIONS.includes(lives) ? lives : DEFAULT_LIVES,
      round: 1,
      totalRounds: rounds,
      no: 0,
      subPhase: 'times',
      since: Date.now(),
      bag: shuffle(KINDS),
      seen: [],
      fresh: true,
      challenge: { kind: 'quieto' },
      results: new Map(),
      lives: new Map(players.map((p) => [p.id, 0])),
      pools: [0, 0],
      throws: new Map(),
      spent: new Set(),
      verdict: null,
      champions: [],
      wonBy: null,
      points: new Map(players.map((p) => [p.id, 0])),
      tally: { best: new Map(), lost: new Map(), hits: new Map() },
      offline: new Set(),
    };
    return mode === 'grupo' ? { ...base, pools: poolMax(base) } : startRound(base);
  },

  handleAction(state: SaideiraState, playerId: string, action: SaideiraAction): SaideiraState {
    const data = action.data as { no?: unknown; ms?: unknown; value?: unknown; targetId?: unknown } | null;
    if (action.type === 'throw') {
      const to = data?.targetId;
      if (!canThrow(state, playerId) || typeof to !== 'string' || !(state.lives.get(to)! > 0) || state.offline.has(to)) return state;
      // One napkin per face
      if ([...state.throws].some(([from, t]) => t === to && from !== playerId)) return state;
      return { ...state, throws: new Map(state.throws).set(playerId, to) };
    }
    if (action.type !== 'done' || state.subPhase !== 'valendo' || data?.no !== state.no) return state;
    if (state.results.has(playerId) || !standing(state).includes(playerId)) return state;
    const elapsed = Date.now() - state.since;
    const claimed = typeof data.ms === 'number' && Number.isFinite(data.ms) ? data.ms : elapsed;
    const ms = Math.round(Math.max(0, elapsed - TRUST_MS, Math.min(claimed, elapsed)));
    const next = { ...state, results: new Map(state.results).set(playerId, { ...judge(state.challenge, data.value, ms), ms }) };
    return settled(next) ? resolve(next) : next;
  },

  setActivePlayers(state: SaideiraState, activeIds: string[]): SaideiraState {
    const next = { ...state, offline: new Set([...state.names.keys()].filter((id) => !activeIds.includes(id))) };
    return next.subPhase === 'valendo' && next.results.size > 0 && settled(next) ? resolve(next) : next;
  },

  tick(state: SaideiraState): SaideiraState {
    const elapsed = Date.now() - state.since;
    switch (state.subPhase) {
      case 'times': return elapsed >= TIMES_MS ? startRound(state) : state;
      case 'ordem': return elapsed >= orderMs(state.no, state.fresh) ? begin(state) : state;
      case 'valendo': return elapsed >= limitOf(state) + GRACE_MS ? resolve(state) : state;
      case 'placar': return elapsed >= VERDICT_MS ? (endRound(state) ?? nextTask(state)) : state;
      default: return state;
    }
  },

  isPhaseOver(state: SaideiraState): boolean {
    return state.subPhase === 'fim' && Date.now() - state.since >= END_MS;
  },

  nextPhase(state: SaideiraState): SaideiraState {
    return startRound({ ...state, round: state.round + 1 });
  },

  isGameOver(state: SaideiraState): boolean {
    return state.round >= state.totalRounds;
  },

  getPhaseScores(state: SaideiraState): Record<string, number> {
    return Object.fromEntries([...state.names.keys()].map((id) => [id,
      state.mode === 'individual' ? state.points.get(id)! : state.wonBy === null || state.wonBy === teamOf(state, id) ? POINTS.team : 0]));
  },

  getAwards(state: SaideiraState): Award[] {
    const top = (m: Map<string, number>, title: string, detail: (n: number) => string): Award[] => {
      const most = Math.max(0, ...m.values());
      return most ? [{ title, detail: detail(most), ids: [...m].filter(([, n]) => n === most).map(([id]) => id) }] : [];
    };
    const { best, lost, hits } = state.tally;
    return [
      ...top(best, 'Dedo de Ouro', (n) => `O melhor em ${n} desafio${n > 1 ? 's' : ''}`),
      ...top(lost, 'Mão Furada', (n) => `Derramou ${n} chope${n > 1 ? 's' : ''}`),
      ...top(hits, 'Chato Profissional', (n) => `${n} guardanapo${n > 1 ? 's' : ''} na mosca`),
    ];
  },

  getPublicState(state: SaideiraState): SaideiraPublicState {
    const solo = state.mode === 'individual', total = phaseMs(state);
    const started = state.subPhase !== 'times';
    const shown = started && state.subPhase !== 'ordem';
    return {
      subPhase: state.subPhase,
      mode: state.mode,
      round: state.round,
      totalRounds: state.totalRounds,
      no: state.no,
      kind: started ? state.challenge.kind : null,
      fresh: state.fresh,
      challenge: shown ? state.challenge : null,
      maxLives: state.maxLives,
      lives: solo ? Object.fromEntries(state.lives) : null,
      teams: solo ? null : [
        { ids: state.teams[0], score: state.teamScores[0] },
        { ids: state.teams[1], score: state.teamScores[1] },
      ],
      pools: solo ? null : state.pools,
      poolMax: solo ? null : poolMax(state),
      doneIds: state.subPhase === 'valendo' ? [...state.results.keys()] : [],
      thrown: state.subPhase === 'valendo' ? [...state.throws].map(([from, to]) => ({ from, to })) : [],
      verdict: state.verdict,
      champions: state.champions,
      wonBy: state.wonBy,
      points: solo ? Object.fromEntries(state.points) : {},
      timeLeftMs: state.subPhase === 'fim' ? 0 : Math.max(0, total - (Date.now() - state.since)),
      totalTimeMs: total,
    };
  },

  getPrivateState(state: SaideiraState, playerId: string): SaideiraPrivateState {
    const from = state.subPhase === 'valendo' ? [...state.throws].find(([, to]) => to === playerId)?.[0] : undefined;
    return {
      napkinFrom: from ? (state.names.get(from) ?? null) : null,
      canThrow: canThrow(state, playerId),
      aim: state.throws.get(playerId) ?? null,
      result: state.results.get(playerId)?.ok ?? null,
    };
  },

  getTVView(): TVViewType {
    return 'custom';
  },

  getMobileController(state: SaideiraState, playerId: string): MobileControllerType {
    return state.subPhase === 'valendo' && standing(state).includes(playerId) ? 'custom' : 'waiting';
  },
};
