import { DIAL_MAX, DIAL_STEP_MS, LAMP_MS, MAX_ERRORS } from '@tv-party-games/shared';
import type {
  Award, GameDefinition, KegNews, KegTeamSize, MobileControllerType, ModuleKind, Player, PowderKegPrivateState, PowderKegPublicState, PowderKegSubPhase, TVViewType,
} from '@tv-party-games/shared';
import { shuffle } from '../text.js';
import { answerIn, buildModule, KINDS, pagesOf, touch, viewOf, writeManual } from './modules.js';
import type { Manual, Module } from './modules.js';

/*
 * A barrel about to blow up for each team. One person sees it, the others have the manual, and they
 * have to talk. The first team to disarm everything, or the last one in one piece, takes the round.
 */

export type PowderKegAction =
  | { type: 'touch'; data: { module: number; at: number } }
  | { type: 'hold'; data: { module: number } }
  | { type: 'release'; data: { module: number; at: number } } // the number the phone was showing
  | { type: 'let-go'; data: unknown };                        // the finger slipped: no harm done

interface Fuse { left: number; at: number; speed: number; stopped: boolean; patience: number } // patience: how much longer it may stop in this round

interface Keg {
  ids: string[];
  score: number;
  gained: number;
  modules: Module[];
  errors: number;
  fuse: Fuse;
  calmUntil: number;
  state: 'lit' | 'disarmed' | 'boom';
}

interface PowderKegState {
  mode: KegTeamSize;
  size: number;
  baseFuseMs: number;
  subPhase: PowderKegSubPhase;
  since: number;
  round: number;
  totalRounds: number;
  kinds: ModuleKind[];
  manual: Manual;
  teams: Keg[];
  winner: number | null;
  wonBy: 'disarmed' | 'standing' | null;
  news: KegNews[];
  newsNo: number;
  offline: Map<string, number>; // since when
  away: Set<string>;            // offline for so long that somebody else took over
  stale: boolean;               // somebody came back: everybody needs their part again
  tally: { hands: Map<string, number>; voice: Map<string, number>; errors: Map<string, number> };
}

// ─── Numbers ─────────────────────────────────────────────────────────────────

export const TEAMS_MS = 7_000;
export const END_MS = 4_500;
export const GRACE_MS = 8_000;
export const PATIENCE_MS = 24_000;
export const CALM_MS = 700;
export const MODULE_POINTS = 10;
export const WIN_POINTS = 50;
export const SPEED = [1, 1.3, 1.7];
const NEWS_KEPT = 6;
export const COUNTS: Record<KegTeamSize, number[]> = { pairs: [4, 6], trios: [6, 9] };

export const introMs = (round: number) => (round === 1 ? 10_000 : 7_000);
export const modulesIn = (round: number) => Math.min(KINDS.length, 2 + round);
export const fuseFor = (base: number, round: number) => base + (modulesIn(round) - 3) * 30_000;

// ─── Helpers ─────────────────────────────────────────────────────────────────

const teamOf = (s: PowderKegState, id: string) => s.teams.findIndex((t) => t.ids.includes(id));
const phaseMs = (s: PowderKegState) => ({ teams: TEAMS_MS, intro: introMs(s.round), live: 0, end: END_MS })[s.subPhase];
const bump = (m: Map<string, number>, id: string) => new Map(m).set(id, (m.get(id) ?? 0) + 1);
const doneIn = (t: Keg) => t.modules.filter((m) => m.solved).length;
const fuseLeft = (f: Fuse) => Math.max(0, f.stopped ? f.left : f.left - (Date.now() - f.at) * f.speed);

function withTeam(s: PowderKegState, k: number, change: Partial<Keg>): PowderKegState {
  return { ...s, teams: s.teams.map((t, i) => (i === k ? { ...t, ...change } : t)) };
}

function tell(s: PowderKegState, team: number, kind: KegNews['kind'], byId: string | null = null, module: ModuleKind | null = null): PowderKegState {
  const n = s.newsNo + 1;
  return { ...s, newsNo: n, news: [...s.news, { n, team, kind, byId, module }].slice(-NEWS_KEPT) };
}

/** Changes how the fuse burns from now on. */
function reset(f: Fuse, change: Partial<Fuse>): Fuse {
  const now = Date.now();
  return { ...f, left: fuseLeft(f), patience: f.stopped ? Math.max(0, f.patience - (now - f.at)) : f.patience, at: now, ...change };
}

/** Who does what, counting only the people who are around. Nobody is left without a part. */
function partsOf(s: PowderKegState, t: Keg): { barrelId: string | null; manualIds: string[] } {
  const turn = (s.round - 1) % Math.max(1, t.ids.length);
  const order = [...t.ids.slice(turn), ...t.ids.slice(0, turn)].filter((id) => !s.away.has(id));
  const [barrelId = null, ...readers] = order;
  return { barrelId, manualIds: readers.length || !barrelId ? readers : [barrelId] };
}

const dropValves = (modules: Module[]): Module[] => (modules.some((m) => m.kind === 'valve' && m.heldAt !== null) ? modules.map((m) => (m.kind === 'valve' ? { ...m, heldAt: null } : m)) : modules);

/** Between two moments, a valve is let go only where its own pair of hands dropped or changed. The other tables notice nothing. */
function freeValves(before: PowderKegState, after: PowderKegState): PowderKegState {
  const teams = after.teams.map((t) => {
    const hands = partsOf(before, t).barrelId, stays = hands === partsOf(after, t).barrelId && !(hands && after.offline.has(hands));
    return stays ? t : { ...t, modules: dropValves(t.modules) };
  });
  return { ...after, teams };
}

// ─── Rounds ──────────────────────────────────────────────────────────────────

function startRound(s: PowderKegState, round: number): PowderKegState {
  const now = Date.now(), manual = writeManual();
  const kinds = shuffle(KINDS).slice(0, modulesIn(round));
  const taken = new Map<ModuleKind, string[]>();
  /** What another table shouts must never be the answer here. */
  const build = (kind: ModuleKind): Module => {
    const used = taken.get(kind) ?? [];
    let m = buildModule(kind, manual, round);
    for (let i = 0; i < 200 && used.includes(answerIn(m)); i++) m = buildModule(kind, manual, round);
    taken.set(kind, [...used, answerIn(m)]);
    return m;
  };
  return {
    ...s, round, kinds, manual, subPhase: 'intro', since: now, winner: null, wonBy: null, news: [],
    // Same modules for everybody, each barrel with its own contents and its own order
    teams: s.teams.map((t) => ({
      ...t, gained: 0, errors: 0, calmUntil: 0, state: 'lit', modules: shuffle(kinds).map(build),
      fuse: { left: fuseFor(s.baseFuseMs, round), at: now, speed: SPEED[0]!, stopped: true, patience: PATIENCE_MS },
    })),
  };
}

function light(s: PowderKegState): PowderKegState {
  const now = Date.now();
  return { ...s, subPhase: 'live', since: now, teams: s.teams.map((t) => ({ ...t, fuse: { ...t.fuse, at: now, stopped: false } })) };
}

function finish(s: PowderKegState, winner: number | null, wonBy: PowderKegState['wonBy']): PowderKegState {
  return {
    ...s, winner, wonBy, subPhase: 'end', since: Date.now(),
    teams: s.teams.map((t, k) => {
      const gained = doneIn(t) * MODULE_POINTS + (k === winner ? WIN_POINTS : 0);
      return { ...t, gained, score: t.score + gained, modules: dropValves(t.modules), fuse: reset(t.fuse, { stopped: true }) };
    }),
  };
}

function checkEnd(s: PowderKegState): PowderKegState {
  if (s.subPhase !== 'live') return s;
  const first = s.teams.findIndex((t) => t.state === 'disarmed');
  if (first >= 0) return finish(s, first, 'disarmed');
  const standing = s.teams.flatMap((t, k) => (t.state === 'lit' ? [k] : []));
  if (standing.length === 1) return finish(s, standing[0]!, 'standing');
  return standing.length ? s : finish(s, null, null);
}

const blowUp = (s: PowderKegState, k: number): PowderKegState =>
  tell(withTeam(s, k, { state: 'boom', modules: dropValves(s.teams[k]!.modules), fuse: reset(s.teams[k]!.fuse, { stopped: true }) }), k, 'boom');

function mistake(s: PowderKegState, k: number, i: number, module: Module, playerId: string): PowderKegState {
  const t = s.teams[k]!, errors = t.errors + 1;
  const said = tell({ ...s, tally: { ...s.tally, errors: bump(s.tally.errors, playerId) } }, k, 'error', playerId, module.kind);
  const next = withTeam(said, k, {
    errors, calmUntil: Date.now() + CALM_MS, modules: t.modules.map((m, j) => (j === i ? module : m)),
    fuse: reset(t.fuse, { speed: SPEED[Math.min(errors, SPEED.length - 1)]! }),
  });
  return errors >= MAX_ERRORS ? checkEnd(blowUp(next, k)) : next;
}

function progress(s: PowderKegState, k: number, i: number, module: Module, playerId: string): PowderKegState {
  const modules = s.teams[k]!.modules.map((m, j) => (j === i ? module : m));
  let next = withTeam(s, k, { modules });
  if (!module.solved) return next;
  let { voice } = s.tally;
  for (const id of partsOf(s, s.teams[k]!).manualIds) if (id !== playerId) voice = bump(voice, id);
  next = tell({ ...next, tally: { ...s.tally, hands: bump(s.tally.hands, playerId), voice } }, k, 'solved', playerId, module.kind);
  return modules.every((m) => m.solved) ? checkEnd(tell(withTeam(next, k, { state: 'disarmed' }), k, 'disarmed', playerId)) : next;
}

// ─── The valve ───────────────────────────────────────────────────────────────

/**
 * The number that counts is the one on the phone, if the server's clock could have been showing it,
 * or the ones beside it. Before the lamp comes on, letting go means nothing.
 */
function letGo(heldMs: number, shown: number): number | null {
  if (shown === 0 || heldMs < LAMP_MS - DIAL_STEP_MS / 2) return null;
  const step = Math.max(0, Math.floor((heldMs - LAMP_MS) / DIAL_STEP_MS));
  const near = [step - 1, step, step + 1].filter((n) => n >= 0).map((n) => (n % DIAL_MAX) + 1);
  return near.includes(shown) ? shown : (step % DIAL_MAX) + 1;
}

// ─── Clockwork ───────────────────────────────────────────────────────────────

/** People who have been gone for long give their part away. */
function noticeAbsence(s: PowderKegState): PowderKegState {
  const now = Date.now();
  const gone = [...s.offline].filter(([id, since]) => !s.away.has(id) && now - since >= GRACE_MS).map(([id]) => id);
  if (!gone.length) return s.stale ? { ...s, stale: false } : s;
  return freeValves(s, { ...s, stale: false, away: new Set([...s.away, ...gone]) });
}

function burn(s: PowderKegState): PowderKegState {
  let next = s;
  for (const [k, t] of s.teams.entries()) {
    if (t.state !== 'lit') continue;
    const missing = t.ids.some((id) => s.offline.has(id) && !s.away.has(id));
    const patience = t.fuse.stopped ? t.fuse.patience - (Date.now() - t.fuse.at) : t.fuse.patience;
    const stopped = missing && patience > 0;
    if (stopped !== t.fuse.stopped) next = withTeam(next, k, { fuse: reset(t.fuse, { stopped }) });
    else if (fuseLeft(t.fuse) <= 0) next = blowUp(next, k);
  }
  return checkEnd(next);
}

// ─── Definition ──────────────────────────────────────────────────────────────

const modeFor = (players: number, settings: Record<string, unknown>): KegTeamSize => {
  const asked = settings['powderKegTeams'];
  return asked === 'pairs' || asked === 'trios' ? asked : players > 6 ? 'trios' : 'pairs';
};

export const powderKegDefinition: GameDefinition<PowderKegState, PowderKegAction, PowderKegPublicState, PowderKegPrivateState> = {
  info: {
    id: 'powder-keg',
    name: 'Barril de Pólvora',
    description: 'Um vê o barril, o outro tem o manual. Conversem antes que exploda.',
    emoji: '💣',
    minPlayers: 4,
    maxPlayers: 9,
    playerCounts: [4, 6, 9],
    estimatedMinutes: 10,
    totalRounds: 2,
    roundOptions: [1, 2, 3], // times each person is at the barrel
    tags: ['teams', 'talking', 'rush'],
  },
  pollMs: 100,

  refuse(players, settings) {
    const mode = modeFor(players, settings);
    return COUNTS[mode].includes(players) ? null : mode === 'pairs' ? 'Em duplas, este jogo é para 4 ou 6 jogadores.' : 'Em trios, este jogo é para 6 ou 9 jogadores.';
  },

  initialize(players: Player[], times: number, settings: Record<string, unknown> = {}): PowderKegState {
    const order = shuffle(players.map((p) => p.id));
    const mode = modeFor(order.length, settings), size = mode === 'pairs' ? 2 : 3;
    const crews = Math.max(2, Math.ceil(order.length / size));
    const fuse = settings['powderKegFuseMs'];
    const base: PowderKegState = {
      mode, size,
      baseFuseMs: fuse === 120_000 || fuse === 240_000 ? fuse : 180_000,
      subPhase: 'teams',
      since: Date.now(),
      round: 1,
      totalRounds: times * size,
      kinds: [],
      manual: writeManual(),
      teams: Array.from({ length: crews }, (_, k) => ({
        ids: order.filter((_id, i) => i % crews === k), score: 0, gained: 0, modules: [], errors: 0, calmUntil: 0, state: 'lit' as const,
        fuse: { left: 0, at: 0, speed: 1, stopped: true, patience: PATIENCE_MS },
      })),
      winner: null, wonBy: null, news: [], newsNo: 0,
      offline: new Map(), away: new Set(), stale: false,
      tally: { hands: new Map(), voice: new Map(), errors: new Map() },
    };
    return { ...startRound(base, 1), subPhase: 'teams' };
  },

  handleAction(state: PowderKegState, playerId: string, action: PowderKegAction): PowderKegState {
    const k = teamOf(state, playerId), t = state.teams[k];
    if (state.subPhase !== 'live' || !t || t.state !== 'lit' || partsOf(state, t).barrelId !== playerId || fuseLeft(t.fuse) <= 0) return state;
    if (action.type === 'let-go') { const modules = dropValves(t.modules); return modules === t.modules ? state : withTeam(state, k, { modules }); }
    const { module: i, at } = (action.data ?? {}) as { module?: unknown; at?: unknown };
    const m = typeof i === 'number' ? t.modules[i] : undefined;
    if (!m || m.solved || Date.now() < t.calmUntil) return state;
    if (m.kind === 'valve') {
      if (action.type === 'hold') return withTeam(state, k, { modules: t.modules.map((x) => (x === m ? { ...m, heldAt: Date.now() } : x)) });
      if (action.type !== 'release' || m.heldAt === null) return state;
      const number = letGo(Date.now() - m.heldAt, typeof at === 'number' ? at : -1), free = { ...m, heldAt: null };
      if (number === null) return progress(state, k, i as number, free, playerId);
      return number === m.target ? progress(state, k, i as number, { ...free, solved: true }, playerId) : mistake(state, k, i as number, free, playerId);
    }
    if (action.type !== 'touch' || typeof at !== 'number') return state;
    const done = touch(m, at);
    return !done ? state : done.ok ? progress(state, k, i as number, done.module, playerId) : mistake(state, k, i as number, done.module, playerId);
  },

  setActivePlayers(state: PowderKegState, activeIds: string[]): PowderKegState {
    const everyone = state.teams.flatMap((t) => t.ids);
    const offline = new Map(everyone.filter((id) => !activeIds.includes(id)).map((id) => [id, state.offline.get(id) ?? Date.now()]));
    const back = [...state.offline.keys()].some((id) => !offline.has(id));
    return freeValves(state, { ...state, offline, stale: state.stale || back, away: new Set([...state.away].filter((id) => offline.has(id))) });
  },

  tick(state: PowderKegState): PowderKegState {
    const s = noticeAbsence(state), elapsed = Date.now() - s.since;
    switch (s.subPhase) {
      case 'teams': return elapsed >= TEAMS_MS ? { ...s, subPhase: 'intro', since: Date.now() } : s;
      case 'intro': return elapsed >= introMs(s.round) ? light(s) : s;
      case 'live': return burn(s);
      default: return s;
    }
  },

  isPhaseOver(state: PowderKegState): boolean {
    return state.subPhase === 'end' && Date.now() - state.since >= END_MS;
  },

  nextPhase(state: PowderKegState): PowderKegState {
    return startRound(state, state.round + 1);
  },

  isGameOver(state: PowderKegState): boolean {
    return state.subPhase === 'end' && state.round >= state.totalRounds;
  },

  getPhaseScores(state: PowderKegState): Record<string, number> {
    return Object.fromEntries(state.teams.flatMap((t) => t.ids.map((id) => [id, t.gained])));
  },

  getAwards(state: PowderKegState): Award[] {
    const top = (m: Map<string, number>, title: string, detail: (n: number) => string): Award[] => {
      const most = Math.max(0, ...m.values());
      return most ? [{ title, detail: detail(most), ids: [...m].filter(([, n]) => n === most).map(([id]) => id) }] : [];
    };
    const { hands, voice, errors } = state.tally;
    return [
      ...top(hands, 'Mãos de Fada', (n) => `Desarmou ${n} ${n > 1 ? 'partes' : 'parte'} do barril`),
      ...top(voice, 'Manual Ambulante', (n) => `Leu a saída de ${n} ${n > 1 ? 'partes' : 'parte'}`),
      ...top(errors, 'Pavio Curto', (n) => `${n} erro${n > 1 ? 's' : ''} no barril`),
    ];
  },

  getPublicState(state: PowderKegState): PowderKegPublicState {
    const total = phaseMs(state);
    return {
      subPhase: state.subPhase,
      mode: state.mode,
      round: state.round,
      totalRounds: state.totalRounds,
      kinds: state.kinds,
      teams: state.teams.map((t) => ({
        ids: t.ids, score: t.score, gained: t.gained, ...partsOf(state, t), done: doneIn(t), errors: t.errors,
        leftMs: Math.round(fuseLeft(t.fuse)), speed: t.fuse.speed, waiting: state.subPhase === 'live' && t.state === 'lit' && t.fuse.stopped, state: t.state,
      })),
      fuseMs: fuseFor(state.baseFuseMs, state.round),
      winner: state.winner,
      wonBy: state.wonBy,
      news: state.news,
      timeLeftMs: state.subPhase === 'end' ? 0 : Math.max(0, total - (Date.now() - state.since)),
      totalTimeMs: total,
    };
  },

  getPrivateState(state: PowderKegState, playerId: string): PowderKegPrivateState {
    const nothing: PowderKegPrivateState = { role: null, modules: [], pages: [], solved: [], half: null };
    const t = state.teams[teamOf(state, playerId)];
    if (!t || state.subPhase === 'teams') return nothing;
    const { barrelId, manualIds } = partsOf(state, t);
    const hands = barrelId === playerId, reads = manualIds.includes(playerId);
    // Until the fuse is lit everybody knows their part, but not what is in it
    const open = state.subPhase === 'live' && t.state === 'lit';
    const split = manualIds.length === 2 && reads, part = manualIds[0] === playerId ? 1 : 2;
    return {
      role: hands ? (reads ? 'both' : 'barrel') : reads ? 'manual' : null,
      modules: hands && open ? t.modules.map(viewOf) : [],
      pages: reads && open ? pagesOf(state.manual, state.kinds, split ? part : null) : [],
      solved: t.modules.filter((m) => m.solved).map((m) => m.kind),
      half: split ? { part, otherId: manualIds[2 - part]! } : null,
    };
  },

  getTVView(): TVViewType {
    return 'custom';
  },

  getMobileController(state: PowderKegState): MobileControllerType {
    return state.subPhase === 'live' ? 'custom' : 'waiting';
  },
};
