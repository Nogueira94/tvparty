import test from 'node:test';
import assert from 'node:assert/strict';
import {
  sleepingVillageDefinition as game, dealRoles, GONE_MS, MAX_NIGHTS, PHASE_MS, WIN_POINTS,
} from '../src/games/sleeping-village/definition.js';
import type { SleepingVillageRole, SleepingVillageSubPhase } from '../src/games/sleeping-village/definition.js';
import { clock, one, players, seed } from './helpers.js';

type S = ReturnType<typeof game.initialize>;
const pub = (s: S) => game.getPublicState(s);
const priv = (s: S, id: string) => game.getPrivateState(s, id);
const act = (s: S, id: string, type: string, data: unknown = {}) => game.handleAction(s, id, { type, data } as never);

class Table {
  s: S; pass = clock(); ids: string[];
  constructor(n: number, settings: Record<string, unknown> = {}) {
    this.ids = players(n).map((p) => p.id);
    this.s = game.initialize(players(n), 1, settings);
  }
  get p() { return pub(this.s); }
  who(role: SleepingVillageRole, k = 0) { return this.ids.filter((id) => priv(this.s, id).myRole === role)[k]!; }
  do(id: string, type: string, data: unknown = {}) { this.s = act(this.s, id, type, data); return this; }
  tick() { this.s = game.tick!(this.s); return this; }
  /** Let the clock run out on the current phase. */
  expire() { this.pass(this.p.totalTimeMs); return this.tick(); }
  at(phase: SleepingVillageSubPhase) { assert.equal(this.p.subPhase, phase); return this; }
  allReady() { for (const id of this.p.aliveIds) this.do(id, 'ready'); return this.tick(); }
  night(victim: string | null) {
    this.at('night');
    for (const id of this.p.aliveIds) if (priv(this.s, id).myRole === 'wolf' && victim) this.do(id, 'pick', { targetId: victim });
    return this.expire();
  }
  vote(target: string | null) {
    this.at('voting');
    for (const id of this.p.aliveIds) this.do(id, 'vote', { targetId: id === target ? null : target });
    return this.tick();
  }
}
const start = (n: number, settings = {}) => new Table(n, settings).allReady().at('night');

test('roles by number of players', () => {
  const count = (n: number) => dealRoles(n).reduce<Record<string, number>>((a, r) => ({ ...a, [r]: (a[r] ?? 0) + 1 }), {});
  assert.deepEqual(count(5), { wolf: 1, fool: 1, villager: 3 });
  assert.deepEqual(count(6), { wolf: 1, fool: 1, hunter: 1, seer: 1, villager: 2 });
  for (let n = 5; n <= 16; n++) {
    const c = count(n);
    assert.equal(dealRoles(n).length, n);
    assert.equal(c['wolf'], n >= 12 ? 3 : n >= 8 ? 2 : 1);
    assert.equal(c['fool'], 1);
    assert.ok(c['wolf']! * 2 < n - 1, 'the wolves never start close to winning');
  }
});

test('the wolves kill, the village votes and wins', () => {
  const t = start(7);
  const wolf = t.who('wolf'), v = t.who('villager');
  t.night(v).at('announcement');
  assert.deepEqual([t.p.news?.cause, t.p.news?.victim?.id, t.p.news?.victim?.role], ['wolves', v, 'villager']);
  t.expire().at('debate').allReady().vote(wolf).at('announcement');
  assert.equal(t.p.news?.victim?.role, 'wolf');
  t.expire().at('end');
  assert.equal(t.p.winner, 'village');
  const scores = game.getPhaseScores(t.s);
  assert.equal(scores[v], WIN_POINTS, 'the dead win with their team too');
  assert.deepEqual([scores[wolf], scores[t.who('fool')]], [0, 0]);
  assert.equal(game.isPhaseOver(t.s), false);
  t.pass(PHASE_MS.end);
  assert.equal(game.isPhaseOver(t.s), true);
});

test('the fool wins by the vote, at any size of table', () => {
  for (const n of [5, 7, 16]) {
    const t = start(n); t.night(null).expire().allReady().vote(t.who('fool')).expire().at('end');
    assert.equal(t.p.winner, 'fool');
    assert.deepEqual(Object.entries(game.getPhaseScores(t.s)).filter(([, x]) => x > 0), [[t.who('fool'), WIN_POINTS]]);
  }
});

test('the fool killed by the wolves or by the hunter wins nothing, and the game goes on', () => {
  const a = start(7); a.night(a.who('fool')).expire().at('debate');
  const b = start(7); b.night(b.who('hunter')).expire().at('hunter').do(b.who('hunter'), 'shoot', { targetId: b.who('fool') }).at('announcement').expire().at('debate');
  for (const t of [a, b]) {
    assert.equal(t.p.winner, null);
    t.allReady().vote(t.who('wolf')).expire().at('end');
    assert.equal(t.p.winner, 'village');
    assert.equal(game.getPhaseScores(t.s)[t.who('fool')], 0);
  }
});

test('five people, no hunter and no seer: a whole game', () => {
  const t = start(5);
  t.night(t.who('villager', 0)).expire().at('debate').allReady().vote(t.who('villager', 1)).expire().at('night');
  // There are dead, but nobody to talk to them
  t.night(t.who('fool')).at('announcement').expire().at('end');
  assert.equal(t.p.winner, 'wolves');
});

test('the wolves win when the numbers are even', () => {
  const t = start(6);
  t.night(t.who('villager', 0)).expire().allReady().vote(t.who('seer')).expire();
  t.night(t.who('villager', 1)).expire().allReady().vote(null).expire();
  assert.equal(t.p.aliveIds.length, 3);
  t.night(t.who('hunter')).expire().at('hunter').expire().at('announcement').expire().at('end');
  assert.equal(t.p.winner, 'wolves');
});

test('hunter: shoots when dying at night or by vote, and the game resumes from the right place', () => {
  const t = start(9);
  const h = t.who('hunter'), v = t.who('villager');
  t.night(h).expire().at('hunter');
  assert.equal(t.p.hunterId, h);
  const before = t.s;
  t.do(v, 'shoot', { targetId: h }); assert.equal(t.s, before, 'only the hunter shoots');
  t.do(h, 'shoot', { targetId: h }); assert.equal(t.s, before, 'not at the dead');
  t.do(h, 'shoot', { targetId: v }).at('announcement');
  assert.deepEqual([t.p.news?.cause, t.p.news?.victim?.id], ['shot', v]);
  t.expire().at('debate');

  const u = start(9); const h2 = u.who('hunter');
  u.night(null).expire().allReady().vote(h2).expire().at('hunter').do(h2, 'shoot', { targetId: u.who('wolf') }).expire().at('night');
  assert.equal(u.p.night, 2);

  const x = start(9); const h3 = x.who('hunter');
  x.night(h3).expire().do(h3, 'shoot', { targetId: null }).at('announcement');
  assert.equal(x.p.news?.victim, null, 'may spare everybody');
});

test('the hunter takes the last wolf: the village wins', () => {
  const t = start(6); const h = t.who('hunter');
  t.night(h).expire().do(h, 'shoot', { targetId: t.who('wolf') }).expire().at('end');
  assert.equal(t.p.winner, 'village');
});

test('the seer talks to the dead, who may lie', () => {
  const t = start(9);
  const c = t.who('seer'), wolf = t.who('wolf'), v1 = t.who('villager', 0), v2 = t.who('villager', 1);
  t.do(c, 'pick', { targetId: wolf }).night(v1).at('announcement');
  assert.equal(priv(t.s, c).readings.length, 0, 'no dead on the first night, no answer');
  t.expire().allReady().vote(null).expire().at('night');
  t.do(c, 'pick', { targetId: wolf }).night(v2).at('spirits');
  assert.deepEqual(priv(t.s, v1).spiritQuestion?.targetId, wolf);
  assert.equal(priv(t.s, c).spiritQuestion, null);
  const before = t.s; t.do(c, 'answer', { yes: true }); assert.equal(t.s, before, 'the living do not answer');
  t.do(v1, 'answer', { yes: false }).tick().at('announcement');
  assert.deepEqual(priv(t.s, c).readings, [{ targetId: wolf, targetName: `Jogador ${wolf.slice(1)}`, yes: 0, no: 1 }]);
  for (const id of t.ids) if (id !== c) assert.deepEqual(priv(t.s, id).readings, []);
});

test('without a living seer, the night skips the spirits', () => {
  const t = start(9);
  t.night(t.who('seer')).expire().allReady().vote(null).expire().night(t.who('villager')).at('announcement');
});

test('voting: a tie, nobody and a changed vote', () => {
  const t = start(7); t.night(null).expire().allReady().at('voting');
  const [a, b] = t.p.aliveIds as [string, string];
  t.do(a, 'vote', { targetId: b }).do(b, 'vote', { targetId: a }).expire().at('announcement');
  assert.equal(t.p.news?.victim, null);
  assert.deepEqual(t.p.news?.votes, { [a]: b, [b]: a });
  t.expire().night(null).expire().allReady();
  t.do(a, 'vote', { targetId: b }).do(a, 'vote', { targetId: null });
  assert.equal(t.p.news?.votes ?? null, null, 'nothing shows before the count');
  assert.ok(!JSON.stringify(t.p).includes('"votes":{'));
  t.expire(); assert.equal(t.p.news?.victim, null);
});

test('night: split wolves use the whole clock; united, the night ends once everybody has chosen', () => {
  const t = start(9);
  const [w1, w2] = [t.who('wolf', 0), t.who('wolf', 1)], [v1, v2] = [t.who('villager', 0), t.who('villager', 1)];
  for (const id of t.ids) if (id !== w1 && id !== w2) t.do(id, 'pick', { targetId: w1 });
  t.do(w1, 'pick', { targetId: v1 }).do(w2, 'pick', { targetId: v2 }).tick().at('night');
  assert.deepEqual(priv(t.s, w1).packPicks, { [w2]: v2 });
  assert.deepEqual(priv(t.s, v1).packPicks, {});
  const before = t.s; t.do(w1, 'pick', { targetId: w2 }); assert.equal(t.s, before, 'a wolf does not attack a wolf');
  t.do(w2, 'pick', { targetId: v1 }).tick().at('announcement');
  assert.equal(t.p.news?.victim?.id, v1);
});

test('offline: the table waits a little and moves on; two nights away means gone', () => {
  const t = start(7);
  const lost = t.who('fool'), rest = t.ids.filter((id) => id !== lost);
  t.s = game.setActivePlayers!(t.s, rest);
  t.night(null).at('announcement'); assert.equal(t.p.news?.gone.length, 0);
  t.expire().at('debate');
  for (const id of rest) t.do(id, 'ready');
  assert.ok(GONE_MS < PHASE_MS.night); t.tick().at('voting');
  for (const id of rest) t.do(id, 'vote', { targetId: null });
  t.tick().expire().night(null).at('announcement');
  assert.deepEqual(t.p.news?.gone.map((x) => x.id), [lost]);
  t.expire(); assert.notEqual(t.p.winner, 'fool', 'leaving is not dying');
});

test('coming back in time resets the count', () => {
  const t = start(7); const x = t.who('villager'), rest = t.ids.filter((id) => id !== x);
  t.s = game.setActivePlayers!(t.s, rest); t.night(null);
  t.s = game.setActivePlayers!(t.s, t.ids); t.s = game.setActivePlayers!(t.s, rest);
  t.expire().allReady().vote(null).expire().night(null);
  assert.equal(t.p.news?.gone.length, 0);
});

test('an idle table ends on the last night', () => {
  const t = new Table(5);
  let steps = 0;
  while (t.p.subPhase !== 'end') { assert.ok(++steps < 200); t.expire(); }
  assert.deepEqual([t.p.night, t.p.winner], [MAX_NIGHTS, 'wolves']);
});

test('debate time: only the values on offer', () => {
  for (const [ask, got] of [[60_000, 60_000], [180_000, 180_000], [1, 120_000], ['x', 120_000], [undefined, 120_000]] as const) {
    const t = start(5, { villageDebateMs: ask }); t.night(null).expire().at('debate');
    assert.equal(t.p.totalTimeMs, got);
  }
});

test('500 random games: they end, have the right winner and leak no secrets', () => {
  const wins: Record<string, number> = {};
  for (let n = 1; n <= 500; n++) {
    const rnd = seed(n), t = new Table(5 + Math.floor(rnd() * 12));
    const flaky = rnd() < 0.3;
    let steps = 0;
    while (t.p.subPhase !== 'end') {
      assert.ok(++steps < 6000, `seed ${n}: never ends`);
      const p = t.p, alive = new Set(p.aliveIds);
      // Public: only roles of the dead, no picks, no early votes
      const text = JSON.stringify({ ...p, dead: [], news: null, counts: null });
      assert.ok(!/"role"|lobo|cartomante|bobo|readings|picks/.test(text), `semente ${n}: vazou ${text}`);
      assert.equal(p.everyone, null);
      for (const d of p.dead) assert.ok(!alive.has(d.id));
      if (p.subPhase !== 'announcement') assert.ok(p.subPhase !== 'voting' || !p.news || p.news.votes === null || p.news.cause !== 'vote', 'old votes');
      for (const id of t.ids) {
        const me = priv(t.s, id);
        assert.equal(me.alive, alive.has(id));
        if (me.alive) assert.equal(me.allRoles, null);
        if (me.myRole !== 'wolf') assert.deepEqual([me.pack, me.packPicks], [[], {}]);
        if (me.myRole !== 'seer') assert.deepEqual(me.readings, []);
      }
      const id = one(t.ids, rnd), targetId = rnd() < 0.1 ? null : one(t.ids, rnd);
      t.do(id, one(['ready', 'pick', 'answer', 'shoot', 'vote', 'lixo'], rnd), one([{ targetId }, { targetId }, { yes: rnd() < 0.5 }, {}, { targetId: 7 }], rnd));
      if (flaky && rnd() < 0.02) t.s = game.setActivePlayers!(t.s, t.ids.filter(() => rnd() < 0.7));
      t.pass(rnd() * 2500); t.tick();
    }
    const { winner, everyone, aliveIds, dead } = t.p;
    assert.equal(aliveIds.length + dead.length, t.ids.length);
    const left = everyone!.filter((f) => aliveIds.includes(f.id));
    const pack = left.filter((f) => f.role === 'wolf').length;
    if (winner === 'village') assert.equal(pack, 0);
    if (winner === 'wolves') assert.ok(pack * 2 >= left.length || t.p.night === MAX_NIGHTS);
    if (winner === 'fool') assert.deepEqual([t.p.news?.victim?.role, t.p.news?.cause], ['fool', 'vote']);
    wins[winner!] = (wins[winner!] ?? 0) + 1;
    assert.ok(Object.values(game.getPhaseScores(t.s)).some((x) => x === WIN_POINTS));
  }
  for (const w of ['village', 'wolves', 'fool']) assert.ok((wins[w] ?? 0) > 10, `${w}: ${wins[w]}`);
});
