import type { Player, GameDefinition, MobileControllerType, TVViewType } from '@tv-party-games/shared';
import { shuffle } from '../text.js';

// ─── Types ───────────────────────────────────────────────────────────────────

export type SleepingVillageRole = 'villager' | 'wolf' | 'hunter' | 'seer' | 'fool';
export type SleepingVillageTeam = 'village' | 'wolves' | 'fool';

export type SleepingVillageSubPhase =
  | 'roles'    // everybody looks at their role
  | 'night'     // everybody alive picks someone; only the wolves' pick kills
  | 'spirits' // the dead answer the fortune teller
  | 'announcement'   // the TV tells what happened
  | 'hunter'   // the dying hunter may take someone along
  | 'debate'
  | 'voting'
  | 'end';

export type SleepingVillageCause = 'wolves' | 'vote' | 'shot';

export interface SleepingVillageFace { id: string; name: string; role: SleepingVillageRole }

export interface SleepingVillageNews {
  cause: SleepingVillageCause;
  victim: SleepingVillageFace | null; // null = nobody died
  gone: SleepingVillageFace[];        // left the table for good
  votes: Record<string, string | null> | null; // voter → target, only after a vote
}

export interface SleepingVillagePublicState {
  subPhase: SleepingVillageSubPhase;
  night: number;
  aliveIds: string[];
  dead: SleepingVillageFace[]; // in the order they fell; their roles are known to all
  counts: Record<SleepingVillageRole, number>; // how the roles were dealt
  doneIds: string[]; // acted, ready or voted in this phase
  hunterId: string | null;
  news: SleepingVillageNews | null;
  winner: SleepingVillageTeam | null;
  everyone: SleepingVillageFace[] | null; // only at the end
  timeLeftMs: number;
  totalTimeMs: number;
}

export interface SleepingVillageReading { targetId: string; targetName: string; yes: number; no: number }

export interface SleepingVillagePrivateState {
  myRole: SleepingVillageRole | null;
  alive: boolean;
  pack: string[];                          // the other wolves, for a wolf
  packPicks: Record<string, string>;       // what they are choosing tonight
  myPick: string | null | undefined;       // null = "nobody" in the vote
  canAct: boolean;
  readings: SleepingVillageReading[];               // fortune teller only
  spiritQuestion: { targetId: string | null; targetName: string | null } | null; // the dead only
  myAnswer: boolean | null;
  allRoles: Record<string, SleepingVillageRole> | null; // the dead see everything
}

export type SleepingVillageAction =
  | { type: 'ready'; data?: unknown }
  | { type: 'pick'; data: { targetId: string } }
  | { type: 'answer'; data: { yes: boolean } }
  | { type: 'shoot'; data: { targetId: string | null } }
  | { type: 'vote'; data: { targetId: string | null } };

interface SleepingVillageState {
  ids: string[];
  names: Map<string, string>;
  roles: Map<string, SleepingVillageRole>;
  alive: Set<string>;
  dead: string[];
  subPhase: SleepingVillageSubPhase;
  since: number;
  night: number;
  debateMs: number;
  picks: Map<string, string>;
  ready: Set<string>;
  votes: Map<string, string | null>;
  answers: Map<string, boolean>;
  readings: SleepingVillageReading[];
  hunterId: string | null;
  news: SleepingVillageNews | null;
  next: 'debate' | 'night'; // where the day goes on after the announcements
  winner: SleepingVillageTeam | null;
  offlineSince: Map<string, number>;
  nightsAway: Map<string, number>;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

export const PHASE_MS: Record<Exclude<SleepingVillageSubPhase, 'debate'>, number> = {
  roles: 25_000,
  night: 35_000,
  spirits: 15_000,
  announcement: 10_000,
  hunter: 25_000,
  voting: 40_000,
  end: 8_000,
};
export const DEBATE_OPTIONS_MS = [60_000, 120_000, 180_000];
export const DEFAULT_DEBATE_MS = 120_000;
export const MAX_NIGHTS = 12;
export const WIN_POINTS = 1000;
/** A phone that locks for a moment still counts as sitting at the table. */
export const GONE_MS = 10_000;
/** Whole nights without a sign of life before someone counts as having left. */
export const NIGHTS_AWAY = 2;

const TEAM: Record<SleepingVillageRole, SleepingVillageTeam> = { villager: 'village', hunter: 'village', seer: 'village', wolf: 'wolves', fool: 'fool' };

/** With five, the hunter and the seer would leave a single villager at the table. */
const ALL_ROLES_FROM = 6;

export function dealRoles(count: number): SleepingVillageRole[] {
  const wolves = count >= 12 ? 3 : count >= 8 ? 2 : 1;
  const special: SleepingVillageRole[] = [...Array<SleepingVillageRole>(wolves).fill('wolf'), 'fool', ...(count >= ALL_ROLES_FROM ? (['hunter', 'seer'] as const) : [])];
  return [...special, ...Array<SleepingVillageRole>(Math.max(0, count - special.length)).fill('villager')];
}

const phaseMs = (s: SleepingVillageState) => (s.subPhase === 'debate' ? s.debateMs : PHASE_MS[s.subPhase]);
const roleOf = (s: SleepingVillageState, id: string): SleepingVillageRole => s.roles.get(id) ?? 'villager';
const nameOf = (s: SleepingVillageState, id: string) => s.names.get(id) ?? '?';
const face = (s: SleepingVillageState, id: string): SleepingVillageFace => ({ id, name: nameOf(s, id), role: roleOf(s, id) });
const awayFor = (s: SleepingVillageState, id: string) => Date.now() - (s.offlineSince.get(id) ?? Infinity);
const wolves = (s: SleepingVillageState) => [...s.alive].filter((id) => roleOf(s, id) === 'wolf');
const teller = (s: SleepingVillageState) => [...s.alive].find((id) => roleOf(s, id) === 'seer');

function go(s: SleepingVillageState, subPhase: SleepingVillageSubPhase): SleepingVillageState {
  return { ...s, subPhase, since: Date.now(), ready: new Set(), votes: new Map(), answers: new Map() };
}

function startNight(s: SleepingVillageState): SleepingVillageState {
  if (s.night >= MAX_NIGHTS) return { ...go(s, 'end'), winner: 'wolves' };
  return { ...go(s, 'night'), night: s.night + 1, picks: new Map(), news: null };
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

function remove(s: SleepingVillageState, ids: string[]): SleepingVillageState {
  const alive = new Set(s.alive);
  for (const id of ids) alive.delete(id);
  return { ...s, alive, dead: [...s.dead, ...ids] };
}

function announce(s: SleepingVillageState, cause: SleepingVillageCause, victimId: string | null, extra: Partial<SleepingVillageNews> = {}): SleepingVillageState {
  const after = victimId ? remove(s, [victimId]) : s;
  return { ...go(after, 'announcement'), news: { cause, victim: victimId ? face(s, victimId) : null, gone: [], votes: null, ...extra } };
}

function dawn(s: SleepingVillageState): SleepingVillageState {
  const pack = wolves(s);
  const victim = favourite(pack.flatMap((id) => s.picks.get(id) ?? []), 'random');

  // Away for whole nights in a row: gone, which is not a death
  const nightsAway = new Map<string, number>();
  for (const id of s.alive) if (!s.picks.has(id) && awayFor(s, id) >= PHASE_MS.night / 2) nightsAway.set(id, (s.nightsAway.get(id) ?? 0) + 1);
  const left = [...nightsAway].filter(([id, n]) => n >= NIGHTS_AWAY && id !== victim).map(([id]) => id);

  const base = remove({ ...s, nightsAway, readings: withReading(s), next: 'debate' }, left);
  return announce(base, 'wolves', victim, { gone: left.map((id) => face(s, id)) });
}

function withReading(s: SleepingVillageState): SleepingVillageReading[] {
  const id = teller(s);
  const target = id && s.picks.get(id);
  if (!target || s.subPhase !== 'spirits' || s.answers.size === 0) return s.readings;
  const yes = [...s.answers.values()].filter(Boolean).length;
  return [...s.readings, { targetId: target, targetName: nameOf(s, target), yes, no: s.answers.size - yes }];
}

function winnerNow(s: SleepingVillageState): SleepingVillageTeam | null {
  const pack = wolves(s).length;
  if (pack === 0) return 'village';
  return pack >= s.alive.size - pack ? 'wolves' : null;
}

function afterNews(s: SleepingVillageState): SleepingVillageState {
  const role = s.news?.victim?.role;
  // Only the vote counts. Killed by the wolves or by the hunter, the fool is one more dead
  if (role === 'fool' && s.news?.cause === 'vote') return { ...go(s, 'end'), winner: 'fool' };
  if (role === 'hunter') return { ...go(s, 'hunter'), hunterId: s.news!.victim!.id };
  const winner = winnerNow(s);
  if (winner) return { ...go(s, 'end'), winner };
  return s.next === 'debate' ? go(s, 'debate') : startNight(s);
}

function countVotes(s: SleepingVillageState): SleepingVillageState {
  const cast = [...s.votes.values()];
  return announce({ ...s, next: 'night' }, 'vote', favourite(cast, 'nobody'), { votes: Object.fromEntries(s.votes) });
}

/** Has everybody the table counts on done their part? If so, no need to run the clock down. */
function everybodyDone(s: SleepingVillageState): boolean {
  const here = (ids: Iterable<string>) => [...ids].filter((id) => awayFor(s, id) < GONE_MS);
  const all = (ids: string[], done: { has(id: string): boolean; size: number }) => done.size > 0 && ids.every((id) => done.has(id));
  switch (s.subPhase) {
    case 'roles': case 'debate': return all(here(s.alive), s.ready);
    case 'voting': return all(here(s.alive), s.votes);
    // A silent phone may be a wolf's, so the night waits for everyone; and a divided pack gets the whole clock
    case 'night': return all([...s.alive], s.picks) && new Set(wolves(s).map((id) => s.picks.get(id))).size <= 1;
    case 'spirits': return here(s.dead).every((id) => s.answers.has(id));
    case 'hunter': return s.hunterId === null || here([s.hunterId]).length === 0;
    default: return false;
  }
}

function advance(s: SleepingVillageState): SleepingVillageState {
  switch (s.subPhase) {
    case 'roles': return startNight(s);
    // With no fortune teller or no dead there is nobody to talk to. Both are public knowledge.
    case 'night': return s.dead.length > 0 && teller(s) ? go(s, 'spirits') : dawn(s);
    case 'spirits': return dawn(s);
    case 'announcement': return afterNews(s);
    case 'hunter': return announce(s, 'shot', null);
    case 'debate': return go(s, 'voting');
    case 'voting': return countVotes(s);
    default: return s;
  }
}

// ─── Definition ──────────────────────────────────────────────────────────────

export const sleepingVillageDefinition: GameDefinition<
  SleepingVillageState,
  SleepingVillageAction,
  SleepingVillagePublicState,
  SleepingVillagePrivateState
> = {
  info: {
    id: 'sleeping-village',
    name: 'Aldeia Dorme',
    description: 'A TV narra, os lobos atacam à noite e a aldeia vota de dia.',
    emoji: '🐺',
    minPlayers: 5,
    maxPlayers: 16,
    estimatedMinutes: 20,
    totalRounds: 1,
    tags: ['papéis', 'bluffing'],
  },

  initialize(players: Player[], _rounds: number, settings?: Record<string, unknown>): SleepingVillageState {
    const ids = players.map((p) => p.id);
    const roles = shuffle(dealRoles(ids.length));
    const wanted = settings?.['villageDebateMs'];
    return {
      ids,
      names: new Map(players.map((p) => [p.id, p.name])),
      roles: new Map(ids.map((id, i) => [id, roles[i]!])),
      alive: new Set(ids),
      dead: [],
      subPhase: 'roles',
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

  handleAction(state: SleepingVillageState, playerId: string, action: SleepingVillageAction): SleepingVillageState {
    const alive = state.alive.has(playerId);
    const data = (action.data ?? {}) as { targetId?: unknown; yes?: unknown };
    const target = typeof data.targetId === 'string' ? data.targetId : null;
    const validTarget = target !== null && state.alive.has(target) && target !== playerId;

    switch (action.type) {
      case 'ready':
        if (!alive || (state.subPhase !== 'roles' && state.subPhase !== 'debate')) return state;
        return { ...state, ready: new Set(state.ready).add(playerId) };

      case 'pick':
        if (state.subPhase !== 'night' || !alive || !validTarget) return state;
        if (roleOf(state, playerId) === 'wolf' && roleOf(state, target) === 'wolf') return state;
        return { ...state, picks: new Map(state.picks).set(playerId, target) };

      case 'answer':
        if (state.subPhase !== 'spirits' || !state.dead.includes(playerId) || typeof data.yes !== 'boolean') return state;
        return { ...state, answers: new Map(state.answers).set(playerId, data.yes) };

      case 'shoot':
        if (state.subPhase !== 'hunter' || playerId !== state.hunterId) return state;
        if (data.targetId !== null && !validTarget) return state;
        return announce(state, 'shot', target);

      case 'vote':
        if (state.subPhase !== 'voting' || !alive) return state;
        if (data.targetId !== null && !validTarget) return state;
        return { ...state, votes: new Map(state.votes).set(playerId, target) };

      default:
        return state;
    }
  },

  setActivePlayers(state: SleepingVillageState, activeIds: string[]): SleepingVillageState {
    const offlineSince = new Map<string, number>();
    const nightsAway = new Map(state.nightsAway);
    for (const id of state.ids) {
      if (activeIds.includes(id)) nightsAway.delete(id);
      else offlineSince.set(id, state.offlineSince.get(id) ?? Date.now());
    }
    return { ...state, offlineSince, nightsAway };
  },

  tick(state: SleepingVillageState): SleepingVillageState {
    if (state.subPhase === 'end') return state;
    if (Date.now() - state.since >= phaseMs(state)) return advance(state);
    return everybodyDone(state) ? advance(state) : state;
  },

  isPhaseOver(state: SleepingVillageState): boolean {
    return state.subPhase === 'end' && Date.now() - state.since >= PHASE_MS.end;
  },

  nextPhase(state: SleepingVillageState): SleepingVillageState {
    return state;
  },

  isGameOver(_state: SleepingVillageState): boolean {
    return true;
  },

  getPhaseScores(state: SleepingVillageState): Record<string, number> {
    return Object.fromEntries(state.ids.map((id) => [id, TEAM[roleOf(state, id)] === state.winner ? WIN_POINTS : 0]));
  },

  getPublicState(state: SleepingVillageState): SleepingVillagePublicState {
    const total = phaseMs(state);
    const counts: Record<SleepingVillageRole, number> = { villager: 0, wolf: 0, hunter: 0, seer: 0, fool: 0 };
    for (const r of state.roles.values()) counts[r]++;
    const done = state.subPhase === 'night' ? state.picks : state.subPhase === 'voting' ? state.votes : state.ready;
    return {
      subPhase: state.subPhase,
      night: state.night,
      aliveIds: [...state.alive],
      dead: state.dead.map((id) => face(state, id)),
      counts,
      doneIds: [...done.keys()],
      hunterId: state.subPhase === 'hunter' ? state.hunterId : null,
      news: state.news,
      winner: state.winner,
      everyone: state.subPhase === 'end' ? state.ids.map((id) => face(state, id)) : null,
      timeLeftMs: state.subPhase === 'end' ? 0 : Math.max(0, total - (Date.now() - state.since)),
      totalTimeMs: total,
    };
  },

  getPrivateState(state: SleepingVillageState, playerId: string): SleepingVillagePrivateState {
    const myRole = state.roles.get(playerId) ?? null;
    const alive = state.alive.has(playerId);
    const wolf = myRole === 'wolf';
    const others = wolf ? state.ids.filter((id) => id !== playerId && roleOf(state, id) === 'wolf') : [];
    const night = state.subPhase === 'night';
    const asked = state.subPhase === 'spirits' && !alive;
    const tellerId = asked ? teller(state) : undefined;
    const target = tellerId ? (state.picks.get(tellerId) ?? null) : null;
    return {
      myRole,
      alive,
      pack: others,
      packPicks: wolf && night && alive ? Object.fromEntries(others.flatMap((id) => (state.picks.has(id) ? [[id, state.picks.get(id)!]] : []))) : {},
      myPick: night ? state.picks.get(playerId) : state.subPhase === 'voting' ? state.votes.get(playerId) : undefined,
      canAct: alive ? ['roles', 'night', 'debate', 'voting'].includes(state.subPhase)
        : asked || (state.subPhase === 'hunter' && playerId === state.hunterId),
      readings: myRole === 'seer' ? state.readings : [],
      spiritQuestion: asked ? { targetId: target, targetName: target ? nameOf(state, target) : null } : null,
      myAnswer: state.answers.get(playerId) ?? null,
      allRoles: alive ? null : Object.fromEntries(state.roles),
    };
  },

  getTVView(state: SleepingVillageState): TVViewType {
    return state.subPhase === 'voting' ? 'voting' : 'custom';
  },

  getMobileController(state: SleepingVillageState, playerId: string): MobileControllerType {
    if (state.subPhase === 'voting' && state.alive.has(playerId)) return 'vote';
    return state.subPhase === 'end' || state.subPhase === 'announcement' ? 'waiting' : 'custom';
  },
};
