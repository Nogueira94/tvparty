import test from 'node:test';
import assert from 'node:assert/strict';
import { MENU_ITEMS } from '@tv-party-games/shared';
import {
  orderUpDefinition as game, buttonsEach, CLOSED_MS, END_MS, FREEZE_MS, introMs, MAX_SHIFTS, maxPatienceFor, ordersAtOnce, patienceMs, RIVAL_SHIFTS, TEAMS_MS, TOAST_MS, TOGETHER_MS, SHIFT_MS,
} from '../src/games/order-up/definition.js';
import type { Twist } from '../src/games/order-up/definition.js';
import { clock, one, players, seed } from './helpers.js';

class Bar {
  s: ReturnType<typeof game.initialize>; pass = clock(); ids: string[];
  constructor(n = 4, settings: Record<string, unknown> = {}, twists: Twist[] = []) {
    this.ids = players(n).map((p) => p.id); this.s = game.initialize(players(n), 1, settings);
    if (this.p.subPhase === 'teams') this.wait(TEAMS_MS);
    this.open(twists);
  }
  open(twists: Twist[] = []) { this.s = { ...this.s, twists }; this.wait(introMs(this.s.shift)); return this.run(3000); }
  get p() { return game.getPublicState(this.s); }
  get b() { return this.s.bars[0]!; }
  priv(id: string) { return game.getPrivateState(this.s, id); }
  wait(ms: number) { this.pass(ms); this.s = game.tick!(this.s); return this; }
  run(ms: number) { for (let i = 0; i < ms; i += 100) this.wait(100); return this; }
  do(type: string, id: string, data: unknown = {}) { this.s = game.handleAction(this.s, id, { type, data } as never); return this; }
  owner(item: number, k = 0) { const b = this.s.bars[k]!; return b.ids.find((id) => b.buttons.get(id)!.includes(item))!; }
  serve(k = 0, i = 0) { const { item } = this.s.bars[k]!.orders[i]!; return this.do('press', this.owner(item, k), { item }); }
  /** A button nobody asked for, and whose it is. */
  idle(k = 0) { const b = this.s.bars[k]!; for (const id of b.ids) for (const item of b.buttons.get(id)!) if (![...b.orders, ...b.gone].some((o) => o.item === item)) return { id, item }; throw new Error('everything ordered'); }
  without(...gone: string[]) { this.s = game.setActivePlayers!(this.s, this.ids.filter((id) => !gone.includes(id))); return this; }
}

test('menu: enough for 20 people, no repeats', () => {
  assert.ok(MENU_ITEMS.length >= 20 * buttonsEach(20), String(MENU_ITEMS.length)); assert.equal(new Set(MENU_ITEMS.map((m) => m.name)).size, MENU_ITEMS.length);
  assert.equal(new Set(MENU_ITEMS.map((m) => `${m.base}/${m.mark}`)).size, MENU_ITEMS.length, 'without names, the picture has to be enough');
  MENU_ITEMS.forEach((m, i) => { assert.equal(m.id, i); assert.ok(m.name.length <= 26, m.name); });
});

test('buttons: a single owner for each item, at any table size', () => {
  for (let n = 2; n <= 20; n++) {
    const t = new Bar(n); const all = [...t.b.buttons.values()].flat();
    assert.equal(all.length, n * buttonsEach(n)); assert.equal(new Set(all).size, all.length); assert.ok(all.every((i) => MENU_ITEMS[i]));
    t.run(6000); assert.ok(t.b.orders.length <= ordersAtOnce(n)); assert.equal(new Set(t.b.orders.map((o) => o.item)).size, t.b.orders.length, 'different orders');
    assert.equal(new Set(t.b.orders.map((o) => o.holderId)).size, t.b.orders.length, 'one per phone');
  }
});

test('an order only shows on the phone that holds it', () => {
  const t = new Bar(5); assert.equal(t.b.orders.length, 5);
  for (const o of t.b.orders) { assert.equal(t.priv(o.holderId).order!.item, o.item); assert.ok(!JSON.stringify(t.p).includes(MENU_ITEMS[o.item]!.name)); }
  assert.ok(!('item' in t.p.bars[0]!.orders[0]!)); let own = 0, all = 0;
  for (let k = 0; k < 60; k++) { const x = new Bar(5); for (const o of x.b.orders) { all++; if (x.owner(o.item) === o.holderId) own++; } } assert.ok(own / all < 0.25, `almost always on somebody else's: ${own}/${all}`);
});

test('serving: points by shift, leaves the queue, and pressing again right after is not a mistake', () => {
  const t = new Bar(4); const { item } = t.b.orders[0]!, id = t.owner(item); t.do('press', id, { item });
  assert.deepEqual([t.b.score, t.b.served, t.b.orders.some((o) => o.item === item)], [10, 1, false]); assert.equal(t.p.feed.at(-1)!.kind, 'served');
  const before = t.b.patience; t.do('press', id, { item }); assert.equal(t.b.patience, before);
  t.do('press', t.ids.find((x) => x !== t.owner(t.b.orders[0]!.item))!, { item: t.b.orders[0]!.item }); assert.equal(t.b.served, 1, 'only with your own button');
  t.do('press', id, { item: 'x' }).do('press', id, null).do('press', 'nobody', { item }); assert.equal(t.b.served, 1);
});

test('wrong press: that player loses their customer, and the phone freezes for a moment', () => {
  const t = new Bar(4); const { id, item } = t.idle(), had = t.b.patience; t.do('press', id, { item });
  assert.deepEqual([t.b.patience, t.b.lost, t.priv(id).order], [had - 1, 1, null]); assert.equal(t.priv(id).frozenMs, FREEZE_MS);
  const again = t.b.buttons.get(id)!.find((i) => i !== item)!; t.do('press', id, { item: again }); assert.equal(t.b.lost, 1, 'travado'); t.run(FREEZE_MS); assert.equal(t.priv(id).frozenMs, 0);
});

test('patience: shorter every shift; a customer who leaves is on whoever had the button', () => {
  for (const pace of ['calm', 'normal', 'fire'] as const) for (let k = 1; k < MAX_SHIFTS; k++) assert.ok(patienceMs(k + 1, 6, pace) <= patienceMs(k, 6, pace) && patienceMs(k, 6, pace) >= 3000);
  const t = new Bar(4); const o = t.b.orders[0]!, deaf = t.owner(o.item); t.run(o.ttl - (Date.now() - o.at)); assert.ok(!t.b.orders.includes(o)); assert.equal(t.s.tally.deaf.get(deaf), 1);
});

test('together: out of patience the bar closes and the game ends, with the record', () => {
  const t = new Bar(4); t.serve(); while (t.p.subPhase === 'live') t.run(1000);
  assert.deepEqual([t.p.subPhase, t.p.closed, t.b.patience, t.b.lost], ['end', true, 0, maxPatienceFor(4)]); assert.equal(game.getRecord!(t.s), 10);
  t.pass(END_MS); assert.ok(game.isPhaseOver(t.s) && game.isGameOver(t.s)); assert.deepEqual(Object.values(game.getPhaseScores(t.s)), [10, 10, 10, 10]);
});

test('two bars: each on its own, closed for a while, back with full patience', () => {
  const t = new Bar(6, { orderUpMode: 'rivals' }); assert.equal(t.p.bars.length, 2); t.serve(1); assert.deepEqual(t.p.bars.map((b) => b.score), [0, 10]);
  while (!t.p.bars[0]!.closedMs) { t.wait(100); for (let i = t.s.bars[1]!.orders.length; i--;) t.serve(1); }
  assert.deepEqual([t.p.subPhase, t.b.orders.length], ['live', 0]); const { id, item } = t.idle(); t.do('press', id, { item }); assert.equal(t.b.patience, 0, 'a closed bar does not serve');
  t.run(CLOSED_MS + 200); assert.deepEqual([t.p.bars[0]!.closedMs, t.b.patience > t.b.maxPatience - 2], [0, true]); assert.equal(game.getRecord!(t.s), null); assert.equal(t.p.totalShifts, RIVAL_SHIFTS);
  assert.match(game.refuse!(3, { orderUpMode: 'rivals' })!, /4/);
});

test('swap: buttons move one phone along, nobody presses by accident', () => {
  const t = new Bar(3, {}, ['swap']); const was = new Map(t.b.buttons); while (t.s.fired < 1) { t.wait(100); for (let i = t.b.orders.length; i--;) t.serve(); }
  assert.deepEqual([...t.b.buttons.values()].flat().sort(), [...was.values()].flat().sort()); for (const id of t.ids) { assert.notDeepEqual(t.b.buttons.get(id), was.get(id)); assert.ok(t.priv(id).frozenMs > 0); }
});

test('tour: it only works together, and the other customers wait', () => {
  const start = () => { const t = new Bar(3, {}, ['tour']); while (!t.b.toast) { t.wait(100); if (!t.b.toast) for (let i = t.b.orders.length; i--;) t.serve(); } return t; };
  const t = start(); const left = t.p.bars[0]!.orders.map((o) => o.leftMs), score = t.b.score; t.do('toast', 'p0').do('toast', 'p1').run(TOGETHER_MS + 100).do('toast', 'p2');
  assert.deepEqual(t.p.bars[0]!.toast!.readyIds, ['p2'], 'took too long: starts over'); assert.deepEqual(t.p.bars[0]!.orders.map((o) => o.leftMs), left);
  t.do('toast', 'p0').do('toast', 'p1'); assert.equal(t.b.toast, null); assert.equal(t.b.score, score + 20); assert.equal(t.p.feed.at(-1)!.kind, 'toast'); assert.deepEqual(t.p.bars[0]!.orders.map((o) => o.leftMs), left);
  const f = start(), had = f.b.patience; f.run(TOAST_MS); assert.deepEqual([f.b.toast, f.b.patience], [null, had - 1]);
});

test('undecided: the order changes halfway, and the old one is no mistake', () => {
  const t = new Bar(4, {}, ['undecided']); let o = t.b.orders.find((x) => x.changeAt); while (!o) { t.serve().run(600); o = t.b.orders.find((x) => x.changeAt); }
  t.run(o.changeAt! - Date.now() + 100); const now = t.b.orders.find((x) => x.id === o.id)!; assert.ok(now.changed && now.item !== o.item); assert.equal(t.priv(now.holderId).order!.changed, true);
  const had = t.b.patience; t.do('press', t.owner(o.item), { item: o.item }); assert.equal(t.b.patience, had);
});

test('twists: none in the first shift, one up to the fifth, two different ones later', () => {
  const t = new Bar(2); for (let k = 1; k <= MAX_SHIFTS; k++) {
    assert.equal(t.p.shift, k); if (k > 1) assert.equal(new Set(t.p.twists).size, k < 6 ? 1 : 2);
    if (t.p.subPhase === 'shift') t.wait(introMs(k)); t.pass(SHIFT_MS); t.s = { ...t.s, bars: t.s.bars.map((b) => ({ ...b, orders: [], toast: null })) }; t.wait(0);
  } assert.deepEqual([t.p.subPhase, t.p.closed], ['end', false], 'the night ends');
});

test('offline: stuck orders vanish without a penalty and no new ones land there', () => {
  const t = new Bar(4); const had = t.b.patience; t.without('p1'); assert.equal(t.b.patience, had); t.run(4000);
  for (const o of t.b.orders) assert.ok(o.holderId !== 'p1' && t.owner(o.item) !== 'p1'); t.without(...t.ids).run(5000); assert.deepEqual([t.b.orders.length, t.p.subPhase], [0, 'live']);
});

test('random games: always end and the numbers add up', () => {
  for (let k = 0; k < 120; k++) {
    const rnd = seed(k + 1), n = 2 + Math.floor(rnd() * 19), t = new Bar(n, { orderUpMode: n >= 4 ? one(['together', 'rivals'], rnd) : 'together', orderUpPace: one(['calm', 'normal', 'fire', 'x'], rnd) }), skill = rnd() * 0.5; let steps = 0;
    while (!game.isPhaseOver(t.s)) {
      assert.ok(++steps < 40_000, `game ${k} never ends`);
      for (const b of t.s.bars) {
        const all = [...b.buttons.values()].flat(); assert.equal(new Set(all).size, all.length); assert.ok(b.patience >= 0 && b.patience <= b.maxPatience && b.score >= 0);
        assert.equal(new Set(b.orders.map((o) => o.item)).size, b.orders.length); for (const o of b.orders) assert.ok(all.includes(o.item) && b.ids.includes(o.holderId));
      }
      const id = one(t.ids, rnd), dice = rnd(), k2 = Math.floor(rnd() * t.s.bars.length);
      if (dice < skill && t.s.bars[k2]!.orders.length) t.serve(k2);
      else if (dice < 0.55) t.do('toast', id);
      else if (dice < 0.56) t.do('press', id, { item: one(t.priv(id).buttons.length ? t.priv(id).buttons : [0], rnd) });
      else if (dice < 0.57) t.without(...t.ids.filter(() => rnd() < 0.3));
      else if (dice < 0.58) t.without();
      else t.wait(Math.floor(rnd() * 600));
    }
    for (const b of t.p.bars) for (const id of b.ids) assert.equal(game.getPhaseScores(t.s)[id], b.score);
    const served = [...t.s.tally.served.values()].reduce((a, b) => a + b, 0); assert.equal(served, t.p.bars.reduce((a, b) => a + b.served, 0));
  }
});
