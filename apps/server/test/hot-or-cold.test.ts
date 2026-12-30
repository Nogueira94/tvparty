import test from 'node:test';
import assert from 'node:assert/strict';
import { hotOrColdDefinition as game, CLUE_MS, DEFAULT_GUESS_MS, GRACE_MS, MOST, pointsFor, readClue, REVEAL_MS, SWAP_MS, TEAMS_MS } from '../src/games/hot-or-cold/definition.js';
import { SCALES } from '../src/games/hot-or-cold/scales.js';
import { clock, one, players, seed } from './helpers.js';

class Table {
  s: ReturnType<typeof game.initialize>; pass = clock(); ids: string[];
  constructor(n = 4, times = 1, settings: Record<string, unknown> = {}) {
    this.ids = players(n).map((p) => p.id);
    this.s = game.initialize(players(n), times, settings);
    if (this.p.subPhase === 'teams') this.wait(TEAMS_MS);
  }
  get p() { return game.getPublicState(this.s); }
  get giver() { return this.p.giverId!; }
  get others() { return this.ids.filter((id) => id !== this.giver); }
  wait(ms: number) { this.pass(ms); this.s = game.tick!(this.s); return this; }
  do(type: string, id: string, data: unknown) { this.s = game.handleAction(this.s, id, { type, data } as never); return this; }
  clue(text = 'pizza de ontem') { return this.do('clue', this.giver, { text }); }
  guess(id: string, value: unknown, done = true) { return this.do('guess', id, { value, done }); }
  aim(target: number) { this.s = { ...this.s, target }; return this; }
  without(...gone: string[]) { this.s = game.setActivePlayers!(this.s, this.ids.filter((id) => !gone.includes(id))); return this; }
  next() { this.pass(REVEAL_MS); assert.ok(game.isPhaseOver(this.s)); this.s = game.nextPhase(this.s); return this; }
}

test('scales: plenty, no repeats, short and without numbers', () => {
  assert.ok(SCALES.length >= 100, String(SCALES.length));
  assert.equal(new Set(SCALES.map((s) => s.join('|').toLowerCase())).size, SCALES.length);
  for (const [a, b] of SCALES) for (const t of [a, b]) assert.ok(t !== '' && t === t.trim() && t.length <= 30 && !/\d/.test(t), t);
});

test('points: full close by, zero far away, always falling', () => {
  assert.deepEqual([0, 2, 35, 60].map((d) => pointsFor(20 + d, 20)), [MOST, MOST, 0, 0]);
  for (let d = 0; d < 80; d++) assert.ok(pointsFor(20 + d, 20) >= pointsFor(21 + d, 20) && pointsFor(20 + d, 20) % 10 === 0);
  assert.equal(pointsFor(10, 30), pointsFor(50, 30), 'either side counts the same');
});

test('clue: no numbers, only from the giver, and the target only on their phone', () => {
  assert.deepEqual(['  pizza   de ontem ', 'uns 75', '50%', '', 7, 'x'.repeat(99)].map(readClue), ['pizza de ontem', null, null, null, null, 'x'.repeat(40)]);
  const t = new Table(4); assert.equal(t.p.target, null);
  assert.equal(game.getPrivateState(t.s, t.giver).target, t.s.target);
  for (const id of t.others) assert.equal(game.getPrivateState(t.s, id).target, null);
  t.do('clue', t.others[0]!, { text: 'oi' }).clue('nota 8'); assert.equal(t.p.subPhase, 'clue');
  t.clue(); assert.deepEqual([t.p.subPhase, t.p.clue, t.p.target], ['guess', 'pizza de ontem', null]);
});

test('swapping the scale: once, without gaining time', () => {
  const t = new Table(3); const first = [t.p.cold, t.p.hot].join(); t.wait(20_000).do('swap', t.giver, {});
  assert.notEqual([t.p.cold, t.p.hot].join(), first); assert.equal(t.p.timeLeftMs, CLUE_MS - 20_000); assert.equal(game.getPrivateState(t.s, t.giver).canSwap, false);
  const second = [t.p.cold, t.p.hot].join(); t.do('swap', t.giver, {}); assert.equal([t.p.cold, t.p.hot].join(), second);
});

test('guesses: count on release, can change until all are locked, and the giver earns the average', () => {
  const t = new Table(4).aim(50).clue(); const [a, b, c] = t.others as [string, string, string];
  t.guess(t.giver, 50); assert.equal(t.s.guesses.size, 0, 'the giver does not guess');
  t.guess(a, 10, false).guess(a, 50).guess(b, 500).guess(b, 'x').guess(b, NaN); assert.equal(t.s.guesses.get(b)!.value, 100);
  t.guess(b, 40, false); assert.deepEqual([t.p.subPhase, t.p.doneIds], ['guess', [a]]);
  t.guess(c, 95).guess(b, 40); assert.equal(t.p.subPhase, 'reveal');
  const pts = game.getPhaseScores(t.s); assert.deepEqual([pts[a], pts[b], pts[c]], [300, pointsFor(40, 50), 0]);
  assert.equal(pts[t.giver], Math.round((300 + pointsFor(40, 50)) / 3 / 10) * 10);
  assert.deepEqual(t.p.guesses!.map((g) => g.value), [40, 50, 95]); assert.equal(t.p.target, 50);
});

test('time: a dragged guess counts, no guess scores zero, and the network gets some slack', () => {
  const t = new Table(4).aim(50).clue(); const [a, b, c] = t.others as [string, string, string];
  t.guess(a, 50, false).wait(DEFAULT_GUESS_MS); assert.equal(t.p.subPhase, 'guess'); t.guess(b, 50, false).wait(GRACE_MS);
  const pts = game.getPhaseScores(t.s); assert.deepEqual([pts[a], pts[b], pts[c], pts[t.giver]], [300, 300, 0, 200]);
  const q = new Table(4); q.wait(CLUE_MS + GRACE_MS); assert.deepEqual([q.p.skipped, q.p.target, Object.values(game.getPhaseScores(q.s))], [true, null, [0, 0, 0, 0]]);
});

test('teams: the average of each side, no advantage for the bigger one', () => {
  const t = new Table(5, 1, { hotOrColdMode: 'group' }).aim(50); assert.equal(t.p.totalTurns, 6); t.clue();
  for (const id of t.others) t.guess(id, t.p.teams![0].ids.includes(id) ? 50 : 99);
  assert.deepEqual([t.p.teamPoints, t.p.teams!.map((x) => x.score)], [[300, 0], [300, 0]]);
  for (const [id, pts] of Object.entries(game.getPhaseScores(t.s))) assert.equal(pts, t.p.teams![0].ids.includes(id) ? 300 : 0);
  assert.match(game.refuse!(3, { hotOrColdMode: 'group' })!, /4/); assert.equal(game.refuse!(3, {}), null);
});

test('gone: the turn passes, the round does not wait, and nobody pays for a lost signal', () => {
  const t = new Table(4); const gone = t.giver; t.without(gone).wait(SWAP_MS - 1); assert.equal(t.giver, gone); t.wait(1); assert.notEqual(t.giver, gone);
  t.aim(50).clue(); for (const id of t.others) if (id !== gone) t.guess(id, 50);
  assert.equal(t.p.subPhase, 'reveal'); assert.equal(game.getPhaseScores(t.s)[t.giver], 300, 'the average only counts who was there');
});

test('awards: soulmates, contrarian and bullseye', () => {
  const t = new Table(4, 2);
  for (let k = 0; k < 8; k++) {
    t.aim(50).clue(); for (const id of t.others) t.guess(id, { p0: 50, p1: 53, p2: 70, p3: 99 }[id]);
    if (k < 7) t.next();
  }
  const a = Object.fromEntries(game.getAwards!(t.s).map((x) => [x.title, x.ids.join()])); assert.deepEqual(a, { 'Alma Gêmea': 'p0,p1', 'Do Contra': 'p3', 'Na Mosca': 'p0' });
});

test('random games: always end, totals add up and the target never leaks', () => {
  for (let k = 0; k < 250; k++) {
    const rnd = seed(k + 1), n = 3 + Math.floor(rnd() * 18), t = new Table(n, 1 + Math.floor(rnd() * 3), { hotOrColdMode: one(['group', 'individual'], rnd), hotOrColdGuessMs: one([20_000, 45_000, 7], rnd) });
    const total: Record<string, number> = {}; let steps = 0;
    for (;;) {
      assert.ok(++steps < 20_000, `game ${k} never ends`);
      const p = t.p;
      if (p.subPhase !== 'reveal') { assert.ok(p.target === null && p.guesses === null); for (const id of t.others) assert.equal(game.getPrivateState(t.s, id).target, null); }
      if (game.isPhaseOver(t.s)) {
        for (const [id, pts] of Object.entries(game.getPhaseScores(t.s))) { assert.ok(Number.isInteger(pts) && pts >= 0 && pts <= MOST); total[id] = (total[id] ?? 0) + pts; }
        if (game.isGameOver(t.s)) break;
        t.s = game.nextPhase(t.s); continue;
      }
      const id = one(t.ids, rnd), dice = rnd();
      if (dice < 0.2) t.do('clue', id, { text: one(['oi', '9', '', 'pão de ontem'], rnd) });
      else if (dice < 0.6) t.guess(id, rnd() * 120 - 10, rnd() < 0.7);
      else if (dice < 0.65) t.without(...t.ids.filter(() => rnd() < 0.3));
      else if (dice < 0.7) t.without();
      else if (dice < 0.72) t.do('swap', id, {});
      else t.wait(Math.floor(rnd() * 12_000));
    }
    if (t.p.teams) for (const team of t.p.teams) for (const id of team.ids) assert.equal(total[id], team.score);
    for (const a of game.getAwards!(t.s)) assert.ok(a.ids.length && a.ids.every((id) => t.ids.includes(id)) && !/NaN|Infinity/.test(a.detail), JSON.stringify(a));
  }
});
