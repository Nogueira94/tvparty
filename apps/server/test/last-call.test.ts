import test from 'node:test';
import assert from 'node:assert/strict';
import { lastCallDefinition as game, END_MS, GRACE_MS, orderMs, POINTS, TEAMS_MS, TRUST_MS, VERDICT_MS } from '../src/games/last-call/definition.js';
import { isRanked, judge, KINDS, limitFor, make } from '../src/games/last-call/challenges.js';
import type { Challenge, Kind } from '../src/games/last-call/challenges.js';
import { clock, one, players, seed } from './helpers.js';

/** What a perfect finger would send. */
function answer(c: Challenge): unknown {
  switch (c.kind) {
    case 'fill': return c.line; case 'toast': return 0; case 'fly': return c.hits; case 'bottle': return c.count;
    case 'bill': return c.options.indexOf(c.terms.reduce((a, b) => a + b, 0)); case 'odd_one': return c.odd;
    case 'boss_says': return c.who === 'caneco'; case 'hands_off': return false; default: return c.spots.length;
  }
}
const WRONG: Record<Kind, unknown> = { fill: 100, toast: 60, fly: 0, bottle: 0, bill: null, odd_one: -1, boss_says: null, hands_off: true, sequence: 1, wipe: 0 };

class Table {
  s: ReturnType<typeof game.initialize>; pass = clock(); ids: string[];
  constructor(n = 4, settings: Record<string, unknown> = {}, rounds = 1) {
    this.ids = players(n).map((p) => p.id); this.s = game.initialize(players(n), rounds, settings);
    if (this.p.subPhase === 'teams') this.wait(TEAMS_MS);
  }
  get p() { return game.getPublicState(this.s); }
  wait(ms: number) { this.pass(ms); this.s = game.tick!(this.s); return this; }
  do(type: string, id: string, data: unknown) { this.s = game.handleAction(this.s, id, { type, data } as never); return this; }
  /** Straight to a task of this kind. */
  go(kind: Kind) { if (this.p.subPhase === 'verdict') this.wait(VERDICT_MS); this.s = { ...this.s, challenge: make(kind, this.s.no) }; return this.wait(orderMs(this.s.no, this.s.fresh)); }
  answer(id: string, good = true, ms = Date.now() - this.s.since) { return this.do('done', id, { no: this.s.no, ms, value: good ? answer(this.s.challenge) : WRONG[this.s.challenge.kind] }); }
  aim(from: string, targetId: string) { return this.do('throw', from, { targetId }); }
  without(...gone: string[]) { this.s = game.setActivePlayers!(this.s, this.ids.filter((id) => !gone.includes(id))); return this; }
  set(lives: number[]) { this.s = { ...this.s, lives: new Map(this.ids.map((id, i) => [id, lives[i]!])) }; return this; }
  get left() { return this.ids.map((id) => this.p.lives![id]); }
}

test('tasks: always have an answer, wrong ones fail, and they get shorter', () => {
  seed(7);
  for (const kind of KINDS) for (let no = 1; no <= 40; no++) {
    const c = make(kind, no);
    assert.ok(judge(c, answer(c), 1000).ok, `${kind} ${no}`); assert.ok(!judge(c, WRONG[kind], 1000).ok, `${kind} ${no} errado`);
    for (const junk of [undefined, 'x', NaN, {}, Infinity]) assert.ok(!judge(c, junk, 1).ok, `${kind} aceita ${String(junk)}`);
    if (c.kind === 'bill') { assert.equal(new Set(c.options).size, 4); assert.ok(c.options.every((n) => n > 0)); }
    if (c.kind === 'sequence' || c.kind === 'wipe') assert.equal(new Set(c.spots).size, c.spots.length);
    if (c.kind === 'fill') assert.ok(c.line + c.tol < 100 && (c.line / c.speed) * 1000 < limitFor(kind, no) - 600, `enough time to fill: ${no}`);
    assert.ok(limitFor(kind, no) <= limitFor(kind, Math.max(1, no - 1)) && limitFor(kind, no) >= 1900);
  }
});

test('order first, task later: nobody gets it early', () => {
  const t = new Table(3); assert.deepEqual([t.p.subPhase, t.p.challenge], ['order', null]); assert.ok(t.p.kind);
  t.answer('p0'); assert.equal(t.s.results.size, 0); t.go('bill'); assert.equal(t.p.challenge!.kind, 'bill');
  t.do('done', 'p0', { no: 99, ms: 1, value: 0 }); assert.equal(t.s.results.size, 0, 'answer to another task');
});

test('a miss costs a beer; if hardly anybody misses, so does coming last', () => {
  const t = new Table(4).go('odd_one'); t.pass(1000); t.answer('p0'); t.pass(500); t.answer('p1'); t.pass(500); t.answer('p2'); assert.equal(t.p.subPhase, 'live'); t.pass(300); t.answer('p3');
  assert.deepEqual([t.p.subPhase, t.p.verdict!.losers, t.p.verdict!.best], ['verdict', ['p3'], { id: 'p0', ms: 1000 }]); assert.deepEqual(t.left, [3, 3, 3, 2]);
  assert.deepEqual([t.s.points.get('p0'), t.s.points.get('p1'), t.s.points.get('p3')], [POINTS.survive + POINTS.best, POINTS.survive, 0]);
  t.go('bill'); t.answer('p0', false).answer('p1').answer('p2').answer('p3'); assert.deepEqual(t.p.verdict!.losers, ['p0'], 'one miss is enough');
  t.go('hands_off'); for (const id of t.ids) t.answer(id); assert.deepEqual([t.p.verdict!.losers, t.p.verdict!.best], [[], null], 'nobody comes last at doing nothing');
});

test('aim beats speed, and the clock breaks ties', () => {
  const c = make('fill', 1) as Extract<Challenge, { kind: 'fill' }>;
  const r = (off: number, ms: number) => judge(c, c.line + off, ms).rank; assert.ok(r(1, 5000) < r(2, 100) && r(1, 100) < r(-1, 200));
  assert.equal(isRanked({ kind: 'boss_says', who: 'waiter' }), false);
});

test('everybody misses: all forgiven; no answer counts as a miss', () => {
  const t = new Table(3).go('bill'); for (const id of t.ids) t.answer(id, false); assert.ok(t.p.verdict!.forgiven); assert.deepEqual(t.left, [3, 3, 3]);
  t.go('fly'); t.answer('p1'); t.wait(limitFor('fly', t.s.no) + GRACE_MS - 1); assert.equal(t.p.subPhase, 'live'); t.wait(1); assert.deepEqual(t.p.verdict!.losers, ['p0', 'p2']);
});

test('phone clock: trusted, within what the server saw', () => {
  const ms = (claimed: unknown, real: number) => { const t = new Table(2).go('bill'); t.pass(real); t.do('done', 'p0', { no: t.s.no, ms: claimed, value: answer(t.s.challenge) }); return t.s.results.get('p0')!.ms; };
  assert.deepEqual([ms(2600, 3000), ms(0, 3000), ms(-5, 400), ms(9999, 3000), ms('x', 3000)], [2600, 3000 - TRUST_MS, 0, 3000, 3000]);
});

test('one answer each, and whoever is out does not play', () => {
  const t = new Table(3).set([3, 3, 0]).go('bill'); t.answer('p0', false).answer('p0').answer('p2'); assert.deepEqual([...t.s.results], [['p0', { ok: false, rank: Infinity, ms: 0 }]]);
});

test('one left: takes the round, and the next starts with everybody in', () => {
  const t = new Table(3, {}, 3).set([1, 1, 2]).go('bill'); t.answer('p0').answer('p1', false).answer('p2'); assert.deepEqual(t.p.verdict!.out, ['p1']);
  t.go('bill'); t.answer('p0', false).answer('p2'); t.wait(VERDICT_MS); assert.deepEqual([t.p.subPhase, t.p.champions], ['end', ['p2']]); assert.equal(game.getPhaseScores(t.s)['p2'], 50 + 80 + POINTS.champion);
  t.pass(END_MS); assert.ok(game.isPhaseOver(t.s) && !game.isGameOver(t.s)); t.s = game.nextPhase(t.s); assert.deepEqual([t.p.round, t.p.no, t.left], [2, 1, [3, 3, 3]]); assert.deepEqual(game.getPhaseScores(t.s), { p0: 0, p1: 0, p2: 0 });
});

test('the pest: one napkin per round, a hit brings them back, and none in the final', () => {
  const t = new Table(5).set([0, 0, 2, 2, 2]);
  assert.ok(game.getPrivateState(t.s, 'p0').canThrow); assert.equal(game.getPrivateState(t.s, 'p2').canThrow, false);
  t.aim('p2', 'p3').aim('p0', 'p1').aim('p0', 'p2').aim('p1', 'p2'); assert.deepEqual([...t.s.throws], [['p0', 'p2']], 'only from who is out, at who is in, one per face');
  t.aim('p0', 'p3').aim('p1', 'p2'); t.go('bill'); assert.equal(game.getPrivateState(t.s, 'p3').napkinFrom, 'Jogador 0'); assert.deepEqual(t.p.thrown, [{ from: 'p0', to: 'p3' }, { from: 'p1', to: 'p2' }]);
  t.answer('p2').answer('p3', false).answer('p4'); assert.deepEqual([t.p.verdict!.back, t.left], [['p0'], [1, 0, 2, 1, 2]]);
  t.wait(VERDICT_MS); assert.equal(game.getPrivateState(t.s, 'p1').canThrow, false, 'already threw theirs');
  const f = new Table(4).set([0, 1, 0, 1]); assert.equal(game.getPrivateState(f.s, 'p0').canThrow, false);
  const late = new Table(4).set([0, 1, 1, 1]).aim('p0', 'p1'); late.set([0, 1, 1, 0]).go('bill'); assert.deepEqual([late.p.thrown, late.s.spent.size], [[], 0], 'it became the final: the napkin goes back to the hand');
});

test('teams: the beers are shared, nobody is out, and running dry together is settled', () => {
  const t = new Table(5, { lastCallMode: 'group', lastCallLives: 2 }, 3); const [a, b] = t.p.teams!.map((x) => x.ids) as [string[], string[]];
  assert.deepEqual([t.p.pools, a.length, b.length], [[6, 4], 3, 2]); assert.equal(t.p.lives, null);
  t.go('bill'); for (const id of t.ids) t.answer(id, a.includes(id)); assert.deepEqual(t.p.pools, [6, 2]);
  t.go('bill'); for (const id of t.ids) t.answer(id, a.includes(id)); t.wait(VERDICT_MS); assert.deepEqual([t.p.subPhase, t.p.wonBy, t.p.teams!.map((x) => x.score)], ['end', 0, [100, 0]]);
  for (const [id, pts] of Object.entries(game.getPhaseScores(t.s))) assert.equal(pts, a.includes(id) ? 100 : 0);
  const tie = new Table(4, { lastCallMode: 'group' }); const [x, y] = tie.p.teams!.map((q) => q.ids) as [string[], string[]]; tie.s = { ...tie.s, pools: [1, 1] };
  tie.go('bill'); tie.answer(x[0]!).answer(y[0]!).answer(x[1]!, false).answer(y[1]!, false); assert.deepEqual(tie.p.pools, [1, 1]); tie.wait(VERDICT_MS); assert.equal(tie.p.subPhase, 'order', 'the game goes on');
  assert.match(game.refuse!(3, { lastCallMode: 'group' })!, /4/);
});

test('offline: a miss, but it does not hold up the table', () => {
  const t = new Table(4).go('bill'); t.without('p3'); t.answer('p0').answer('p1').answer('p2'); assert.deepEqual([t.p.subPhase, t.p.verdict!.losers], ['verdict', ['p3']]);
});

test('random games: always end, with somebody left and the right totals', () => {
  for (let k = 0; k < 300; k++) {
    const rnd = seed(k + 1), n = 2 + Math.floor(rnd() * 19), rounds = one([1, 3, 5], rnd), skill = rnd();
    const t = new Table(n, { lastCallMode: n >= 4 ? one(['group', 'individual'], rnd) : 'individual', lastCallLives: one([2, 3, 5, 99], rnd) }, rounds);
    const total: Record<string, number> = {}; let steps = 0;
    for (;;) {
      assert.ok(++steps < 60_000, `game ${k} never ends`);
      const p = t.p;
      assert.ok(p.subPhase !== 'order' || p.challenge === null);
      if (p.lives) { assert.ok(Object.values(p.lives).every((v) => v >= 0 && v <= p.maxLives) && Object.values(p.lives).some((v) => v > 0)); }
      if (p.pools) assert.ok(p.pools[0] + p.pools[1] > 0 && Math.min(...p.pools) >= 0);
      if (game.isPhaseOver(t.s)) {
        assert.ok(p.lives ? p.champions.length > 0 : true);
        for (const [id, pts] of Object.entries(game.getPhaseScores(t.s))) { assert.ok(Number.isInteger(pts) && pts >= 0); total[id] = (total[id] ?? 0) + pts; }
        if (game.isGameOver(t.s)) break;
        t.s = game.nextPhase(t.s); continue;
      }
      const id = one(t.ids, rnd), dice = rnd();
      if (dice < 0.6) t.answer(id, rnd() < skill, rnd() * 5000);
      else if (dice < 0.7) t.aim(id, one(t.ids, rnd));
      else if (dice < 0.72) t.without(...t.ids.filter(() => rnd() < 0.3));
      else if (dice < 0.76) t.without();
      else t.wait(Math.floor(rnd() * 2500));
    }
    if (t.p.teams) for (const team of t.p.teams) for (const id of team.ids) assert.equal(total[id], team.score);
    for (const a of game.getAwards!(t.s)) assert.ok(a.ids.length && a.ids.every((id) => t.ids.includes(id)));
  }
});
