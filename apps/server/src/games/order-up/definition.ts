import { MENU_ITEMS } from '@tv-party-games/shared';
import type { Award, GameDefinition, MobileControllerType, Player, TVViewType } from '@tv-party-games/shared';
import { shuffle } from '../text.js';

/*
 * A crowded bar. Every phone shows an order and a few buttons, and the order is nearly always on
 * somebody else's button: people have to shout. All together in one bar, or two bars at once.
 */

// ─── Types ───────────────────────────────────────────────────────────────────

export type OrderUpMode = 'together' | 'rivals';
export type OrderUpPace = 'calm' | 'normal' | 'fire';
export type Twist = 'blackout' | 'swap' | 'tour' | 'undecided';
export type OrderUpSubPhase =
  | 'teams'    // who works where, two bars only
  | 'shift'    // what comes next
  | 'live'
  | 'end';

export interface PublicOrder { id: number; holderId: string; face: number; leftMs: number; ttl: number }
export type FeedKind = 'served' | 'wrong' | 'lost' | 'toast' | 'walkout' | 'closed' | 'swap';
export interface FeedItem { n: number; bar: 0 | 1; kind: FeedKind; byId: string | null; item: string | null }

export interface PublicBar {
  ids: string[];
  score: number;
  served: number;
  lost: number;
  patience: number;
  maxPatience: number;
  closedMs: number;                 // two bars: shut for a while
  toast: { leftMs: number; totalMs: number; readyIds: string[] } | null; // the coach party
  orders: PublicOrder[];            // who holds it, never what it is: that has to be shouted
}

export interface OrderUpPublicState {
  subPhase: OrderUpSubPhase;
  mode: OrderUpMode;
  shift: number; // from 1
  totalShifts: number;
  twists: Twist[];
  bars: PublicBar[];
  feed: FeedItem[];        // oldest first
  closed: boolean;         // the bar ran out of patience
  timeLeftMs: number;
  totalTimeMs: number;
}

export interface OrderUpPrivateState {
  order: { id: number; item: number; leftMs: number; ttl: number; changed: boolean } | null;
  buttons: number[];       // item ids
  frozenMs: number;
}

export type OrderUpAction =
  | { type: 'press'; data: { item: number } }
  | { type: 'toast'; data: unknown };

interface Order { id: number; item: number; holderId: string; face: number; at: number; ttl: number; changeAt: number | null; changed: boolean }

interface Bar {
  ids: string[];
  buttons: Map<string, number[]>;
  orders: Order[];
  nextAt: number;
  restedAt: Map<string, number>;      // since when each phone has had no order
  gone: { item: number; at: number }[]; // off the list a moment ago: pressing them is no crime
  frozen: Map<string, number>;        // until when
  patience: number;
  maxPatience: number;
  closedUntil: number;
  toast: { at: number; ready: Map<string, number> } | null;
  score: number;
  served: number;
  lost: number;
}

interface OrderUpState {
  mode: OrderUpMode;
  pace: OrderUpPace;
  names: Map<string, string>;
  shift: number;
  totalShifts: number;
  subPhase: OrderUpSubPhase;
  since: number;
  twists: Twist[];
  twistBag: Twist[];
  fired: number;          // how many of the shift's events have happened
  bars: Bar[];
  orderNo: number;
  feed: FeedItem[];
  feedNo: number;
  closed: boolean;
  tally: { served: Map<string, number>; wrong: Map<string, number>; deaf: Map<string, number> };
  offline: Set<string>;
}

// ─── Numbers ─────────────────────────────────────────────────────────────────

export const TEAMS_MS = 6_000;
export const SHIFT_MS = 40_000;
export const END_MS = 3_500;
export const TOAST_MS = 9_000;
/** "All together": this far apart at most. */
export const TOGETHER_MS = 1_500;
export const CLOSED_MS = 8_000;
export const FREEZE_MS = 1_500;
const FORGIVE_MS = 1_500;
const GAP_MS = 450;
export const GROUP_MIN = 4;
export const MAX_SHIFTS = 12;
export const RIVAL_SHIFTS = 5;
const FEED_KEPT = 6;
export const FACES = 6;
const PACE: Record<OrderUpPace, number> = { calm: 1.35, normal: 1, fire: 0.75 };

export const introMs = (shift: number) => (shift === 1 ? 6_000 : 5_000);
/** How long a customer waits: more people make more noise, so they get a little longer. */
export const patienceMs = (shift: number, people: number, pace: OrderUpPace) =>
  Math.round(Math.max(4_000, (11_000 + 350 * people) * 0.87 ** (shift - 1)) * PACE[pace]);
export const ordersAtOnce = (people: number) => (people <= 6 ? people : 6 + Math.floor((people - 6) / 3));
export const buttonsEach = (people: number) => (people > 14 ? 3 : 4);
export const maxPatienceFor = (people: number) => 6 + Math.floor(people / 2);

// ─── Helpers ─────────────────────────────────────────────────────────────────

const pickOne = <T>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)]!;
const isHere = (s: OrderUpState, id: string) => !s.offline.has(id);
const barOf = (s: OrderUpState, id: string) => s.bars.findIndex((b) => b.ids.includes(id));
const phaseMs = (s: OrderUpState) => ({ teams: TEAMS_MS, shift: introMs(s.shift), live: SHIFT_MS, end: END_MS })[s.subPhase];
const bump = (m: Map<string, number>, id: string) => new Map(m).set(id, (m.get(id) ?? 0) + 1);
const ownerOf = (b: Bar, item: number) => b.ids.find((id) => b.buttons.get(id)?.includes(item)) ?? null;
const isOpen = (b: Bar) => b.closedUntil <= Date.now();

function withBar(s: OrderUpState, k: number, change: Partial<Bar>): OrderUpState {
  return { ...s, bars: s.bars.map((b, i) => (i === k ? { ...b, ...change } : b)) };
}

function say(s: OrderUpState, bar: number, kind: FeedKind, byId: string | null = null, item: number | null = null): OrderUpState {
  const n = s.feedNo + 1;
  return { ...s, feedNo: n, feed: [...s.feed, { n, bar: bar as 0 | 1, kind, byId, item: item === null ? null : MENU_ITEMS[item]!.name }].slice(-FEED_KEPT) };
}

/** Whole families go in together, so there is always something that sounds alike. */
function deal(ids: string[]): Map<string, number[]> {
  const each = buttonsEach(ids.length);
  const families = shuffle([...new Set(MENU_ITEMS.map((m) => m.base))]);
  const pool = families.flatMap((f) => shuffle(MENU_ITEMS.filter((m) => m.base === f)).map((m) => m.id)).slice(0, ids.length * each);
  const mixed = shuffle(pool);
  return new Map(ids.map((id, i) => [id, mixed.slice(i * each, (i + 1) * each)]));
}

function startShift(s: OrderUpState, shift: number): OrderUpState {
  let bag = s.twistBag;
  const twists: Twist[] = [];
  for (let i = 0; i < (shift === 1 ? 0 : shift < 6 ? 1 : 2); i++) {
    if (!bag.length) bag = shuffle<Twist>(['blackout', 'swap', 'tour', 'undecided']);
    const twist = bag.find((t) => !twists.includes(t)) ?? bag[0]!;
    twists.push(twist);
    bag = bag.filter((t) => t !== twist);
  }
  return {
    ...s, shift, twists, twistBag: bag, fired: 0, subPhase: 'shift', since: Date.now(),
    bars: s.bars.map((b) => ({
      ...b, buttons: deal(b.ids), orders: [], gone: [], frozen: new Map(), toast: null, closedUntil: 0,
      patience: s.mode === 'rivals' || shift === 1 ? b.maxPatience : Math.min(b.maxPatience, b.patience + 2),
    })),
  };
}

function open(s: OrderUpState): OrderUpState {
  const now = Date.now();
  return { ...s, subPhase: 'live', since: now, bars: s.bars.map((b) => ({ ...b, nextAt: now, restedAt: new Map(b.ids.map((id) => [id, now])) })) };
}

/** Something nobody is waiting for, on the button of somebody who is here and preferably not the holder. */
function pickItem(s: OrderUpState, b: Bar, holderId: string, not: number[] = []): number | null {
  const busy = [...b.orders.map((o) => o.item), ...b.gone.map((g) => g.item), ...not];
  const load = (id: string) => b.orders.filter((o) => ownerOf(b, o.item) === id).length;
  const free = b.ids.filter((id) => isHere(s, id)).map((id) => ({ id, items: (b.buttons.get(id) ?? []).filter((i) => !busy.includes(i)) })).filter((x) => x.items.length);
  const others = free.filter((x) => x.id !== holderId);
  const from = others.length && Math.random() < 0.9 ? others : free;
  if (!from.length) return null;
  const least = Math.min(...from.map((x) => load(x.id)));
  return pickOne(pickOne(from.filter((x) => load(x.id) === least)).items);
}

function addOrder(s: OrderUpState, k: number): OrderUpState {
  const b = s.bars[k]!, now = Date.now();
  const active = b.ids.filter((id) => isHere(s, id));
  if (now < b.nextAt || b.orders.length >= ordersAtOnce(active.length)) return s;
  const holder = active.filter((id) => !b.orders.some((o) => o.holderId === id)).sort((x, y) => (b.restedAt.get(x) ?? 0) - (b.restedAt.get(y) ?? 0))[0];
  const item = holder ? pickItem(s, b, holder) : null;
  if (!holder || item === null) return s;
  const ttl = patienceMs(s.shift, active.length, s.pace);
  const faces = b.orders.map((o) => o.face), spare = Array.from({ length: FACES }, (_, i) => i).filter((f) => !faces.includes(f));
  const order: Order = {
    id: s.orderNo + 1, item, holderId: holder, face: pickOne(spare.length ? spare : [0, 1, 2, 3, 4, 5]), at: now, ttl, changed: false,
    changeAt: s.twists.includes('undecided') && Math.random() < 0.6 ? now + ttl * 0.4 : null,
  };
  return { ...withBar(s, k, { orders: [...b.orders, order], nextAt: now + GAP_MS }), orderNo: order.id };
}

function dropOrder(b: Bar, order: Order): Partial<Bar> {
  const now = Date.now();
  return {
    orders: b.orders.filter((o) => o !== order), gone: [...b.gone, { item: order.item, at: now }],
    restedAt: new Map(b.restedAt).set(order.holderId, now), nextAt: Math.max(b.nextAt, now + GAP_MS),
  };
}

/** One customer less. No patience left: the end, or a while with the door shut. */
function loseOne(s: OrderUpState, k: number, change: Partial<Bar> = {}): OrderUpState {
  const b = { ...s.bars[k]!, ...change };
  const patience = b.patience - 1;
  const next = withBar(s, k, { ...change, patience: Math.max(0, patience), lost: b.lost + 1 });
  if (patience > 0) return next;
  if (s.mode === 'together') return { ...say(next, k, 'closed'), closed: true, subPhase: 'end', since: Date.now() };
  return say(withBar(next, k, { orders: [], toast: null, closedUntil: Date.now() + CLOSED_MS }), k, 'closed');
}

function press(s: OrderUpState, k: number, playerId: string, item: number): OrderUpState {
  const b = s.bars[k]!, now = Date.now();
  if (!isOpen(b) || b.toast || (b.frozen.get(playerId) ?? 0) > now || !b.buttons.get(playerId)?.includes(item)) return s;
  const order = b.orders.find((o) => o.item === item);
  if (order) {
    const next = say(withBar(s, k, { ...dropOrder(b, order), served: b.served + 1, score: b.score + 10 * s.shift }), k, 'served', playerId, item);
    return { ...next, tally: { ...s.tally, served: bump(s.tally.served, playerId) } };
  }
  if (b.gone.some((g) => g.item === item)) return s; // a moment too late, not a mistake
  const mine = b.orders.find((o) => o.holderId === playerId);
  const said = say({ ...s, tally: { ...s.tally, wrong: bump(s.tally.wrong, playerId) } }, k, 'wrong', playerId, item);
  return loseOne(said, k, { ...(mine ? dropOrder(b, mine) : {}), frozen: new Map(b.frozen).set(playerId, now + FREEZE_MS) });
}

// ─── The coach party ─────────────────────────────────────────────────────────

/** Orders wait while everybody toasts. */
function endToast(s: OrderUpState, k: number, ok: boolean): OrderUpState {
  const b = s.bars[k]!, now = Date.now(), pause = now - b.toast!.at;
  const back: Partial<Bar> = {
    toast: null, nextAt: now + GAP_MS,
    orders: b.orders.map((o) => ({ ...o, at: o.at + pause, changeAt: o.changeAt === null ? null : o.changeAt + pause })),
  };
  if (!ok) return loseOne(say(s, k, 'walkout'), k, back);
  const people = b.ids.filter((id) => isHere(s, id)).length;
  return say(withBar(s, k, { ...back, score: b.score + 10 * s.shift * Math.ceil(people / 2), patience: Math.min(b.maxPatience, b.patience + 1) }), k, 'toast');
}

function checkToast(s: OrderUpState, k: number): OrderUpState {
  const b = s.bars[k]!, now = Date.now();
  if (!b.toast) return s;
  const active = b.ids.filter((id) => isHere(s, id));
  const ready = new Map([...b.toast.ready].filter(([, at]) => now - at <= TOGETHER_MS));
  if (active.length && active.every((id) => ready.has(id))) return endToast(s, k, true);
  if (now - b.toast.at >= TOAST_MS) return endToast(s, k, false);
  return ready.size === b.toast.ready.size ? s : withBar(s, k, { toast: { ...b.toast, ready } });
}

// ─── Clockwork ───────────────────────────────────────────────────────────────

/** When things happen in a shift, as a part of its length. */
const eventsOf = (s: OrderUpState): { part: number; twist: Twist }[] => [
  ...(s.twists.includes('tour') ? [{ part: 0.25, twist: 'tour' as const }, { part: 0.65, twist: 'tour' as const }] : []),
  ...(s.twists.includes('swap') ? [{ part: 0.5, twist: 'swap' as const }] : []),
].sort((a, b) => a.part - b.part);

function fire(s: OrderUpState, twist: Twist): OrderUpState {
  const now = Date.now();
  let next = s;
  for (const [k, b] of s.bars.entries()) {
    if (!isOpen(b)) continue;
    if (twist === 'tour') next = withBar(next, k, { toast: { at: now, ready: new Map() } });
    else {
      // Everybody's buttons go one phone over; nobody may press until they have seen them
      const active = b.ids.filter((id) => isHere(s, id)), buttons = new Map(b.buttons);
      active.forEach((id, i) => buttons.set(active[(i + 1) % active.length]!, b.buttons.get(id)!));
      next = say(withBar(next, k, { buttons, frozen: new Map(b.ids.map((id) => [id, now + FREEZE_MS])) }), k, 'swap');
    }
  }
  return next;
}

function runBar(s: OrderUpState, k: number): OrderUpState {
  let next = checkToast(s, k);
  if (next.subPhase === 'end' || next.bars[k]!.toast || !isOpen(next.bars[k]!)) return next;
  const now = Date.now();

  let b = next.bars[k]!;
  if (b.closedUntil) next = withBar(next, k, { closedUntil: 0, patience: b.maxPatience, nextAt: now });
  if (b.gone.some((g) => now - g.at > FORGIVE_MS)) next = withBar(next, k, { gone: b.gone.filter((g) => now - g.at <= FORGIVE_MS) });
  if ([...b.frozen.values()].some((until) => until <= now)) next = withBar(next, k, { frozen: new Map([...b.frozen].filter(([, until]) => until > now)) });

  for (const order of next.bars[k]!.orders) {
    b = next.bars[k]!;
    if (!b.orders.includes(order)) continue; // the bar shut in the meantime
    if (now - order.at >= order.ttl) {
      const deaf = ownerOf(b, order.item);
      next = say(deaf ? { ...next, tally: { ...next.tally, deaf: bump(next.tally.deaf, deaf) } } : next, k, 'lost', order.holderId, order.item);
      next = loseOne(next, k, dropOrder(b, order));
      if (next.subPhase === 'end' || !isOpen(next.bars[k]!)) return next;
    } else if (order.changeAt !== null && now >= order.changeAt) {
      const item = pickItem(next, b, order.holderId);
      const changed: Order = item === null ? { ...order, changeAt: null } : { ...order, item, changeAt: null, changed: true };
      next = withBar(next, k, { orders: b.orders.map((o) => (o === order ? changed : o)), ...(item === null ? {} : { gone: [...b.gone, { item: order.item, at: now }] }) });
    }
  }
  return addOrder(next, k);
}

function run(s: OrderUpState): OrderUpState {
  const elapsed = Date.now() - s.since;
  if (elapsed >= SHIFT_MS) {
    if (s.shift >= s.totalShifts) return { ...s, subPhase: 'end', since: Date.now() };
    return startShift(s, s.shift + 1);
  }
  let next = s;
  const due = eventsOf(s)[s.fired];
  if (due && elapsed >= due.part * SHIFT_MS) next = { ...fire(s, due.twist), fired: s.fired + 1 };
  for (let k = 0; k < s.bars.length && next.subPhase === 'live'; k++) next = runBar(next, k);
  return next;
}

// ─── Definition ──────────────────────────────────────────────────────────────

const newBar = (ids: string[]): Bar => ({
  ids, buttons: new Map(), orders: [], nextAt: 0, restedAt: new Map(), gone: [], frozen: new Map(),
  patience: maxPatienceFor(ids.length), maxPatience: maxPatienceFor(ids.length), closedUntil: 0, toast: null, score: 0, served: 0, lost: 0,
});

export const orderUpDefinition: GameDefinition<OrderUpState, OrderUpAction, OrderUpPublicState, OrderUpPrivateState> = {
  info: {
    id: 'order-up',
    name: 'Sai um Chope!',
    description: 'O bar lotou. Seu pedido está no celular de outra pessoa: grite até alguém servir.',
    emoji: '🛎️',
    minPlayers: 2,
    maxPlayers: 20,
    estimatedMinutes: 5,
    totalRounds: 1,
    tags: ['cooperative', 'rush', 'teams'],
  },
  pollMs: 100,

  refuse(players, settings) {
    return settings['orderUpMode'] === 'rivals' && players < GROUP_MIN ? `Com dois bares, este jogo precisa de pelo menos ${GROUP_MIN} jogadores.` : null;
  },

  initialize(players: Player[], _rounds: number, settings: Record<string, unknown> = {}): OrderUpState {
    const order = shuffle(players.map((p) => p.id));
    const mode: OrderUpMode = settings['orderUpMode'] === 'rivals' && order.length >= GROUP_MIN ? 'rivals' : 'together';
    const pace = settings['orderUpPace'];
    const base: OrderUpState = {
      mode,
      pace: pace === 'calm' || pace === 'fire' ? pace : 'normal',
      names: new Map(players.map((p) => [p.id, p.name])),
      shift: 1,
      totalShifts: mode === 'rivals' ? RIVAL_SHIFTS : MAX_SHIFTS,
      subPhase: 'teams',
      since: Date.now(),
      twists: [],
      twistBag: [],
      fired: 0,
      bars: mode === 'rivals' ? [newBar(order.filter((_, i) => i % 2 === 0)), newBar(order.filter((_, i) => i % 2 === 1))] : [newBar(order)],
      orderNo: 0,
      feed: [],
      feedNo: 0,
      closed: false,
      tally: { served: new Map(), wrong: new Map(), deaf: new Map() },
      offline: new Set(),
    };
    return mode === 'rivals' ? base : startShift(base, 1);
  },

  handleAction(state: OrderUpState, playerId: string, action: OrderUpAction): OrderUpState {
    const k = barOf(state, playerId);
    if (state.subPhase !== 'live' || k < 0 || Date.now() - state.since >= SHIFT_MS) return state;
    if (action.type === 'toast') {
      const { toast } = state.bars[k]!;
      return toast ? checkToast(withBar(state, k, { toast: { ...toast, ready: new Map(toast.ready).set(playerId, Date.now()) } }), k) : state;
    }
    const item = (action.data as { item?: unknown } | null)?.item;
    return action.type === 'press' && typeof item === 'number' ? press(state, k, playerId, item) : state;
  },

  setActivePlayers(state: OrderUpState, activeIds: string[]): OrderUpState {
    const offline = new Set([...state.names.keys()].filter((id) => !activeIds.includes(id)));
    let next: OrderUpState = { ...state, offline };
    // Orders held by, or waiting for, somebody without signal: nobody is to blame
    for (const [k, b] of state.bars.entries()) {
      const stuck = b.orders.filter((o) => offline.has(o.holderId) || offline.has(ownerOf(b, o.item) ?? ''));
      if (stuck.length) next = withBar(next, k, { orders: b.orders.filter((o) => !stuck.includes(o)), gone: [...b.gone, ...stuck.map((o) => ({ item: o.item, at: Date.now() }))] });
    }
    return next;
  },

  tick(state: OrderUpState): OrderUpState {
    const elapsed = Date.now() - state.since;
    switch (state.subPhase) {
      case 'teams': return elapsed >= TEAMS_MS ? startShift(state, 1) : state;
      case 'shift': return elapsed >= introMs(state.shift) ? open(state) : state;
      case 'live': return run(state);
      default: return state;
    }
  },

  isPhaseOver(state: OrderUpState): boolean {
    return state.subPhase === 'end' && Date.now() - state.since >= END_MS;
  },

  nextPhase(state: OrderUpState): OrderUpState {
    return state;
  },

  isGameOver(state: OrderUpState): boolean {
    return state.subPhase === 'end';
  },

  getPhaseScores(state: OrderUpState): Record<string, number> {
    return Object.fromEntries(state.bars.flatMap((b) => b.ids.map((id) => [id, b.score])));
  },

  getAwards(state: OrderUpState): Award[] {
    const top = (m: Map<string, number>, title: string, detail: (n: number) => string): Award[] => {
      const most = Math.max(0, ...m.values());
      return most ? [{ title, detail: detail(most), ids: [...m].filter(([, n]) => n === most).map(([id]) => id) }] : [];
    };
    const { served, wrong, deaf } = state.tally;
    return [
      ...top(served, 'Garçom do Mês', (n) => `Serviu ${n} cliente${n > 1 ? 's' : ''}`),
      ...top(wrong, 'Dedo Nervoso', (n) => `${n} pedido${n > 1 ? 's' : ''} que ninguém fez`),
      ...top(deaf, 'Surdo do Balcão', (n) => `Não ouviu ${n} pedido${n > 1 ? 's' : ''}`),
    ];
  },

  /** Two bars play against each other, not against the night. */
  getRecord(state: OrderUpState): number | null {
    return state.mode === 'together' ? state.bars[0]!.score : null;
  },

  getPublicState(state: OrderUpState): OrderUpPublicState {
    const now = Date.now(), total = phaseMs(state);
    return {
      subPhase: state.subPhase,
      mode: state.mode,
      shift: state.shift,
      totalShifts: state.totalShifts,
      twists: state.twists,
      bars: state.bars.map((b) => ({
        ids: b.ids, score: b.score, served: b.served, lost: b.lost, patience: b.patience, maxPatience: b.maxPatience,
        closedMs: Math.max(0, b.closedUntil - now),
        toast: b.toast && { leftMs: Math.max(0, TOAST_MS - (now - b.toast.at)), totalMs: TOAST_MS, readyIds: [...b.toast.ready.keys()] },
        orders: b.orders.map((o) => ({ id: o.id, holderId: o.holderId, face: o.face, leftMs: leftOf(b, o), ttl: o.ttl })),
      })),
      feed: state.feed,
      closed: state.closed,
      timeLeftMs: state.subPhase === 'end' ? 0 : Math.max(0, total - (now - state.since)),
      totalTimeMs: total,
    };
  },

  getPrivateState(state: OrderUpState, playerId: string): OrderUpPrivateState {
    const b = state.bars[barOf(state, playerId)];
    const playing = b && (state.subPhase === 'shift' || state.subPhase === 'live');
    const order = playing ? b.orders.find((o) => o.holderId === playerId) : undefined;
    return {
      order: order ? { id: order.id, item: order.item, leftMs: leftOf(b!, order), ttl: order.ttl, changed: order.changed } : null,
      buttons: playing ? (b.buttons.get(playerId) ?? []) : [],
      frozenMs: playing ? Math.max(0, (b.frozen.get(playerId) ?? 0) - Date.now()) : 0,
    };
  },

  getTVView(): TVViewType {
    return 'custom';
  },

  getMobileController(state: OrderUpState): MobileControllerType {
    return state.subPhase === 'live' ? 'custom' : 'waiting';
  },
};

/** Time stands still for the customers while the coach party is in. */
function leftOf(b: Bar, o: Order): number {
  return Math.max(0, Math.round(o.ttl - ((b.toast?.at ?? Date.now()) - o.at)));
}
