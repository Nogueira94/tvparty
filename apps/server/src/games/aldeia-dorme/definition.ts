import type { Player, GameDefinition, MobileControllerType, TVViewType } from '@tv-party-games/shared';
import { shuffle } from '../text.js';

// ─── Types ───────────────────────────────────────────────────────────────────

export type AldeiaRole = 'aldeao' | 'lobo' | 'cacador' | 'cartomante' | 'bobo';
export type AldeiaTeam = 'aldeia' | 'lobos' | 'bobo';

export type AldeiaSubPhase =
  | 'papeis'    // everybody looks at their role
  | 'noite'     // everybody alive picks someone; only the wolves' pick kills
  | 'espiritos' // the dead answer the fortune teller
  | 'anuncio'   // the TV tells what happened
  | 'cacador'   // the dying hunter may take someone along
  | 'debate'
  | 'votacao'
  | 'fim';

export type AldeiaCause = 'lobos' | 'voto' | 'tiro';

export interface AldeiaFace { id: string; name: string; role: AldeiaRole }

export interface AldeiaNews {
  cause: AldeiaCause;
  victim: AldeiaFace | null; // null = nobody died
  gone: AldeiaFace[];        // left the table for good
  votes: Record<string, string | null> | null; // voter → target, only after a vote
}

export interface AldeiaPublicState {
  subPhase: AldeiaSubPhase;
  night: number;
  aliveIds: string[];
  dead: AldeiaFace[]; // in the order they fell; their roles are known to all
  counts: Record<AldeiaRole, number>; // how the roles were dealt
  doneIds: string[]; // acted, ready or voted in this phase
  hunterId: string | null;
  news: AldeiaNews | null;
  winner: AldeiaTeam | null;
  everyone: AldeiaFace[] | null; // only at the end
  timeLeftMs: number;
  totalTimeMs: number;
}

export interface AldeiaReading { targetId: string; targetName: string; yes: number; no: number }

export interface AldeiaPrivateState {
  myRole: AldeiaRole | null;
  alive: boolean;
  pack: string[];                          // the other wolves, for a wolf
  packPicks: Record<string, string>;       // what they are choosing tonight
  myPick: string | null | undefined;       // null = "ninguém" in the vote
  canAct: boolean;
  readings: AldeiaReading[];               // fortune teller only
  spiritQuestion: { targetId: string | null; targetName: string | null } | null; // the dead only
  myAnswer: boolean | null;
  allRoles: Record<string, AldeiaRole> | null; // the dead see everything
}

export type AldeiaAction =
  | { type: 'ready'; data?: unknown }
  | { type: 'pick'; data: { targetId: string } }
  | { type: 'answer'; data: { yes: boolean } }
  | { type: 'shoot'; data: { targetId: string | null } }
  | { type: 'vote'; data: { targetId: string | null } };

interface AldeiaState {
  ids: string[];
  names: Map<string, string>;
  roles: Map<string, AldeiaRole>;
  alive: Set<string>;
  dead: string[];
  subPhase: AldeiaSubPhase;
  since: number;
  night: number;
  debateMs: number;
  picks: Map<string, string>;
  ready: Set<string>;
  votes: Map<string, string | null>;
  answers: Map<string, boolean>;
  readings: AldeiaReading[];
  hunterId: string | null;
  news: AldeiaNews | null;
  next: 'debate' | 'noite'; // where the day goes on after the announcements
  winner: AldeiaTeam | null;
  offlineSince: Map<string, number>;
  nightsAway: Map<string, number>;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

export const PHASE_MS: Record<Exclude<AldeiaSubPhase, 'debate'>, number> = {
  papeis: 25_000,
  noite: 35_000,
  espiritos: 15_000,
  anuncio: 10_000,
  cacador: 25_000,
  votacao: 40_000,
  fim: 8_000,
};
export const DEBATE_OPTIONS_MS = [60_000, 120_000, 180_000];
export const DEFAULT_DEBATE_MS = 120_000;
export const MAX_NIGHTS = 12;
export const WIN_POINTS = 1000;
/** A phone that locks for a moment still counts as sitting at the table. */
export const GONE_MS = 10_000;
/** Whole nights without a sign of life before someone counts as having left. */
export const NIGHTS_AWAY = 2;

const TEAM: Record<AldeiaRole, AldeiaTeam> = { aldeao: 'aldeia', cacador: 'aldeia', cartomante: 'aldeia', lobo: 'lobos', bobo: 'bobo' };

export function dealRoles(count: number): AldeiaRole[] {
  const wolves = count >= 12 ? 3 : count >= 8 ? 2 : 1;
  const special: AldeiaRole[] = [...Array<AldeiaRole>(wolves).fill('lobo'), 'cacador', 'cartomante', 'bobo'];
  return [...special, ...Array<AldeiaRole>(Math.max(0, count - special.length)).fill('aldeao')];
}

const phaseMs = (s: AldeiaState) => (s.subPhase === 'debate' ? s.debateMs : PHASE_MS[s.subPhase]);
const roleOf = (s: AldeiaState, id: string): AldeiaRole => s.roles.get(id) ?? 'aldeao';
const nameOf = (s: AldeiaState, id: string) => s.names.get(id) ?? '?';
const face = (s: AldeiaState, id: string): AldeiaFace => ({ id, name: nameOf(s, id), role: roleOf(s, id) });
const awayFor = (s: AldeiaState, id: string) => Date.now() - (s.offlineSince.get(id) ?? Infinity);
const wolves = (s: AldeiaState) => [...s.alive].filter((id) => roleOf(s, id) === 'lobo');
const teller = (s: AldeiaState) => [...s.alive].find((id) => roleOf(s, id) === 'cartomante');

function go(s: AldeiaState, subPhase: AldeiaSubPhase): AldeiaState {
  return { ...s, subPhase, since: Date.now(), ready: new Set(), votes: new Map(), answers: new Map() };
}

function startNight(s: AldeiaState): AldeiaState {
  if (s.night >= MAX_NIGHTS) return { ...go(s, 'fim'), winner: 'lobos' };
  return { ...go(s, 'noite'), night: s.night + 1, picks: new Map(), news: null };
}

/** Most chosen; `tie` decides what happens when there is no single favourite. */
function favourite<T>(choices: T[], tie: 'random' | 'nobody'): T | null {
  const count = new Map<T, number>();
  for (const c of choices) count.set(c, (count.get(c) ?? 0) + 1);
  const best = Math.max(0, ...count.values());
  const top = [...count].filter(([, n]) => n === best).map(([c]) => c);
  if (top.length === 0 || (top.length > 1 && tie === 'nobody')) return null;
  return top[Math.floor(Math.random() * top.length)]!;
}

function remove(s: AldeiaState, ids: string[]): AldeiaState {
  const alive = new Set(s.alive);
  for (const id of ids) alive.delete(id);
  return { ...s, alive, dead: [...s.dead, ...ids] };
}

function announce(s: AldeiaState, cause: AldeiaCause, victimId: string | null, extra: Partial<AldeiaNews> = {}): AldeiaState {
  const after = victimId ? remove(s, [victimId]) : s;
  return { ...go(after, 'anuncio'), news: { cause, victim: victimId ? face(s, victimId) : null, gone: [], votes: null, ...extra } };
}

function dawn(s: AldeiaState): AldeiaState {
  const pack = wolves(s);
  const victim = favourite(pack.flatMap((id) => s.picks.get(id) ?? []), 'random');

  // Away for whole nights in a row: gone, which is not a death
  const nightsAway = new Map<string, number>();
  for (const id of s.alive) if (!s.picks.has(id) && awayFor(s, id) >= PHASE_MS.noite / 2) nightsAway.set(id, (s.nightsAway.get(id) ?? 0) + 1);
  const left = [...nightsAway].filter(([id, n]) => n >= NIGHTS_AWAY && id !== victim).map(([id]) => id);

  const base = remove({ ...s, nightsAway, readings: withReading(s), next: 'debate' }, left);
  return announce(base, 'lobos', victim, { gone: left.map((id) => face(s, id)) });
}

function withReading(s: AldeiaState): AldeiaReading[] {
  const id = teller(s);
  const target = id && s.picks.get(id);
  if (!target || s.subPhase !== 'espiritos' || s.answers.size === 0) return s.readings;
  const yes = [...s.answers.values()].filter(Boolean).length;
  return [...s.readings, { targetId: target, targetName: nameOf(s, target), yes, no: s.answers.size - yes }];
}

function winnerNow(s: AldeiaState): AldeiaTeam | null {
  const pack = wolves(s).length;
  if (pack === 0) return 'aldeia';
  return pack >= s.alive.size - pack ? 'lobos' : null;
}

function afterNews(s: AldeiaState): AldeiaState {
  const role = s.news?.victim?.role;
  if (role === 'bobo') return { ...go(s, 'fim'), winner: 'bobo' };
  if (role === 'cacador') return { ...go(s, 'cacador'), hunterId: s.news!.victim!.id };
  const winner = winnerNow(s);
  if (winner) return { ...go(s, 'fim'), winner };
  return s.next === 'debate' ? go(s, 'debate') : startNight(s);
}

function countVotes(s: AldeiaState): AldeiaState {
  const cast = [...s.votes.values()];
  return announce({ ...s, next: 'noite' }, 'voto', favourite(cast, 'nobody'), { votes: Object.fromEntries(s.votes) });
}

/** Has everybody the table counts on done their part? If so, no need to run the clock down. */
function everybodyDone(s: AldeiaState): boolean {
  const here = (ids: Iterable<string>) => [...ids].filter((id) => awayFor(s, id) < GONE_MS);
  const all = (ids: string[], done: { has(id: string): boolean; size: number }) => done.size > 0 && ids.every((id) => done.has(id));
  switch (s.subPhase) {
    case 'papeis': case 'debate': return all(here(s.alive), s.ready);
    case 'votacao': return all(here(s.alive), s.votes);
    // A silent phone may be a wolf's, so the night waits for everyone; and a divided pack gets the whole clock
    case 'noite': return all([...s.alive], s.picks) && new Set(wolves(s).map((id) => s.picks.get(id))).size <= 1;
    case 'espiritos': return here(s.dead).every((id) => s.answers.has(id));
    case 'cacador': return s.hunterId === null || here([s.hunterId]).length === 0;
    default: return false;
  }
}

function advance(s: AldeiaState): AldeiaState {
  switch (s.subPhase) {
    case 'papeis': return startNight(s);
    // With no fortune teller or no dead there is nobody to talk to. Both are public knowledge.
    case 'noite': return s.dead.length > 0 && teller(s) ? go(s, 'espiritos') : dawn(s);
    case 'espiritos': return dawn(s);
    case 'anuncio': return afterNews(s);
    case 'cacador': return announce(s, 'tiro', null);
    case 'debate': return go(s, 'votacao');
    case 'votacao': return countVotes(s);
    default: return s;
  }
}

// ─── Definition ──────────────────────────────────────────────────────────────

export const aldeiaDormeDefinition: GameDefinition<
  AldeiaState,
  AldeiaAction,
  AldeiaPublicState,
  AldeiaPrivateState
> = {
  info: {
    id: 'aldeia-dorme',
    name: 'Aldeia Dorme',
    description: 'A TV narra, os lobos atacam à noite e a aldeia vota de dia.',
    emoji: '🐺',
    minPlayers: 5,
    maxPlayers: 16,
    estimatedMinutes: 20,
    totalRounds: 1,
    tags: ['papéis', 'blefe'],
  },

  initialize(players: Player[], _rounds: number, settings?: Record<string, unknown>): AldeiaState {
    const ids = players.map((p) => p.id);
    const roles = shuffle(dealRoles(ids.length));
    const wanted = settings?.['aldeiaDebateMs'];
    return {
      ids,
      names: new Map(players.map((p) => [p.id, p.name])),
      roles: new Map(ids.map((id, i) => [id, roles[i]!])),
      alive: new Set(ids),
      dead: [],
      subPhase: 'papeis',
      since: Date.now(),
      night: 0,
      debateMs: typeof wanted === 'number' && DEBATE_OPTIONS_MS.includes(wanted) ? wanted : DEFAULT_DEBATE_MS,
      picks: new Map(),
      ready: new Set(),
      votes: new Map(),
      answers: new Map(),
      readings: [],
      hunterId: null,
      news: null,
      next: 'debate',
      winner: null,
      offlineSince: new Map(),
      nightsAway: new Map(),
    };
  },

  handleAction(state: AldeiaState, playerId: string, action: AldeiaAction): AldeiaState {
    const alive = state.alive.has(playerId);
    const data = (action.data ?? {}) as { targetId?: unknown; yes?: unknown };
    const target = typeof data.targetId === 'string' ? data.targetId : null;
    const validTarget = target !== null && state.alive.has(target) && target !== playerId;

    switch (action.type) {
      case 'ready':
        if (!alive || (state.subPhase !== 'papeis' && state.subPhase !== 'debate')) return state;
        return { ...state, ready: new Set(state.ready).add(playerId) };

      case 'pick':
        if (state.subPhase !== 'noite' || !alive || !validTarget) return state;
        if (roleOf(state, playerId) === 'lobo' && roleOf(state, target) === 'lobo') return state;
        return { ...state, picks: new Map(state.picks).set(playerId, target) };

      case 'answer':
        if (state.subPhase !== 'espiritos' || !state.dead.includes(playerId) || typeof data.yes !== 'boolean') return state;
        return { ...state, answers: new Map(state.answers).set(playerId, data.yes) };

      case 'shoot':
        if (state.subPhase !== 'cacador' || playerId !== state.hunterId) return state;
        if (data.targetId !== null && !validTarget) return state;
        return announce(state, 'tiro', target);

      case 'vote':
        if (state.subPhase !== 'votacao' || !alive) return state;
        if (data.targetId !== null && !validTarget) return state;
        return { ...state, votes: new Map(state.votes).set(playerId, target) };

      default:
        return state;
    }
  },

  setActivePlayers(state: AldeiaState, activeIds: string[]): AldeiaState {
    const offlineSince = new Map<string, number>();
    const nightsAway = new Map(state.nightsAway);
    for (const id of state.ids) {
      if (activeIds.includes(id)) nightsAway.delete(id);
      else offlineSince.set(id, state.offlineSince.get(id) ?? Date.now());
    }
    return { ...state, offlineSince, nightsAway };
  },

  tick(state: AldeiaState): AldeiaState {
    if (state.subPhase === 'fim') return state;
    if (Date.now() - state.since >= phaseMs(state)) return advance(state);
    return everybodyDone(state) ? advance(state) : state;
  },

  isPhaseOver(state: AldeiaState): boolean {
    return state.subPhase === 'fim' && Date.now() - state.since >= PHASE_MS.fim;
  },

  nextPhase(state: AldeiaState): AldeiaState {
    return state;
  },

  isGameOver(_state: AldeiaState): boolean {
    return true;
  },

  getPhaseScores(state: AldeiaState): Record<string, number> {
    return Object.fromEntries(state.ids.map((id) => [id, TEAM[roleOf(state, id)] === state.winner ? WIN_POINTS : 0]));
  },

  getPublicState(state: AldeiaState): AldeiaPublicState {
    const total = phaseMs(state);
    const counts: Record<AldeiaRole, number> = { aldeao: 0, lobo: 0, cacador: 0, cartomante: 0, bobo: 0 };
    for (const r of state.roles.values()) counts[r]++;
    const done = state.subPhase === 'noite' ? state.picks : state.subPhase === 'votacao' ? state.votes : state.ready;
    return {
      subPhase: state.subPhase,
      night: state.night,
      aliveIds: [...state.alive],
      dead: state.dead.map((id) => face(state, id)),
      counts,
      doneIds: [...done.keys()],
      hunterId: state.subPhase === 'cacador' ? state.hunterId : null,
      news: state.news,
      winner: state.winner,
      everyone: state.subPhase === 'fim' ? state.ids.map((id) => face(state, id)) : null,
      timeLeftMs: state.subPhase === 'fim' ? 0 : Math.max(0, total - (Date.now() - state.since)),
      totalTimeMs: total,
    };
  },

  getPrivateState(state: AldeiaState, playerId: string): AldeiaPrivateState {
    const myRole = state.roles.get(playerId) ?? null;
    const alive = state.alive.has(playerId);
    const wolf = myRole === 'lobo';
    const others = wolf ? state.ids.filter((id) => id !== playerId && roleOf(state, id) === 'lobo') : [];
    const night = state.subPhase === 'noite';
    const asked = state.subPhase === 'espiritos' && !alive;
    const tellerId = asked ? teller(state) : undefined;
    const target = tellerId ? (state.picks.get(tellerId) ?? null) : null;
    return {
      myRole,
      alive,
      pack: others,
      packPicks: wolf && night && alive ? Object.fromEntries(others.flatMap((id) => (state.picks.has(id) ? [[id, state.picks.get(id)!]] : []))) : {},
      myPick: night ? state.picks.get(playerId) : state.subPhase === 'votacao' ? state.votes.get(playerId) : undefined,
      canAct: alive ? ['papeis', 'noite', 'debate', 'votacao'].includes(state.subPhase)
        : asked || (state.subPhase === 'cacador' && playerId === state.hunterId),
      readings: myRole === 'cartomante' ? state.readings : [],
      spiritQuestion: asked ? { targetId: target, targetName: target ? nameOf(state, target) : null } : null,
      myAnswer: state.answers.get(playerId) ?? null,
      allRoles: alive ? null : Object.fromEntries(state.roles),
    };
  },

  getTVView(state: AldeiaState): TVViewType {
    return state.subPhase === 'votacao' ? 'voting' : 'custom';
  },

  getMobileController(state: AldeiaState, playerId: string): MobileControllerType {
    if (state.subPhase === 'votacao' && state.alive.has(playerId)) return 'vote';
    return state.subPhase === 'fim' || state.subPhase === 'anuncio' ? 'waiting' : 'custom';
  },
};
