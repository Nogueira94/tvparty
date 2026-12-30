import test from 'node:test';
import assert from 'node:assert/strict';
import { saideiraDefinition as game, END_MS, GRACE_MS, orderMs, POINTS, TIMES_MS, TRUST_MS, VERDICT_MS } from '../src/games/saideira/definition.js';
import { isRanked, judge, KINDS, limitFor, make } from '../src/games/saideira/challenges.js';
import type { Challenge, Kind } from '../src/games/saideira/challenges.js';
import { clock, one, players, seed } from './helpers.js';

/** What a perfect finger would send. */
function answer(c: Challenge): unknown {
  switch (c.kind) {
    case 'encher': return c.line; case 'brinde': return 0; case 'mosca': return c.hits; case 'garrafa': return c.count;
    case 'conta': return c.options.indexOf(c.terms.reduce((a, b) => a + b, 0)); case 'intruso': return c.odd;
    case 'mandou': return c.who === 'caneco'; case 'quieto': return false; default: return c.spots.length;
  }
}
const WRONG: Record<Kind, unknown> = { encher: 100, brinde: 60, mosca: 0, garrafa: 0, conta: null, intruso: -1, mandou: null, quieto: true, sequencia: 1, limpar: 0 };

class Table {
  s: ReturnType<typeof game.initialize>; pass = clock(); ids: string[];
  constructor(n = 4, settings: Record<string, unknown> = {}, rounds = 1) {
    this.ids = players(n).map((p) => p.id); this.s = game.initialize(players(n), rounds, settings);
    if (this.p.subPhase === 'times') this.wait(TIMES_MS);
  }
  get p() { return game.getPublicState(this.s); }
  wait(ms: number) { this.pass(ms); this.s = game.tick!(this.s); return this; }
  do(type: string, id: string, data: unknown) { this.s = game.handleAction(this.s, id, { type, data } as never); return this; }
  /** Straight to a task of this kind. */
  go(kind: Kind) { if (this.p.subPhase === 'placar') this.wait(VERDICT_MS); this.s = { ...this.s, challenge: make(kind, this.s.no) }; return this.wait(orderMs(this.s.no, this.s.fresh)); }
  answer(id: string, good = true, ms = Date.now() - this.s.since) { return this.do('done', id, { no: this.s.no, ms, value: good ? answer(this.s.challenge) : WRONG[this.s.challenge.kind] }); }
  aim(from: string, targetId: string) { return this.do('throw', from, { targetId }); }
  without(...gone: string[]) { this.s = game.setActivePlayers!(this.s, this.ids.filter((id) => !gone.includes(id))); return this; }
  set(lives: number[]) { this.s = { ...this.s, lives: new Map(this.ids.map((id, i) => [id, lives[i]!])) }; return this; }
  get left() { return this.ids.map((id) => this.p.lives![id]); }
}

test('desafios: sempre têm resposta, a errada não passa, e ficam mais curtos', () => {
  seed(7);
  for (const kind of KINDS) for (let no = 1; no <= 40; no++) {
    const c = make(kind, no);
    assert.ok(judge(c, answer(c), 1000).ok, `${kind} ${no}`); assert.ok(!judge(c, WRONG[kind], 1000).ok, `${kind} ${no} errado`);
    for (const junk of [undefined, 'x', NaN, {}, Infinity]) assert.ok(!judge(c, junk, 1).ok, `${kind} aceita ${String(junk)}`);
    if (c.kind === 'conta') { assert.equal(new Set(c.options).size, 4); assert.ok(c.options.every((n) => n > 0)); }
    if (c.kind === 'sequencia' || c.kind === 'limpar') assert.equal(new Set(c.spots).size, c.spots.length);
    if (c.kind === 'encher') assert.ok(c.line + c.tol < 100 && (c.line / c.speed) * 1000 < limitFor(kind, no) - 600, `dá tempo de encher: ${no}`);
    assert.ok(limitFor(kind, no) <= limitFor(kind, Math.max(1, no - 1)) && limitFor(kind, no) >= 1900);
  }
});

test('ordem primeiro, desafio depois: ninguém o recebe antes da hora', () => {
  const t = new Table(3); assert.deepEqual([t.p.subPhase, t.p.challenge], ['ordem', null]); assert.ok(t.p.kind);
  t.answer('p0'); assert.equal(t.s.results.size, 0); t.go('conta'); assert.equal(t.p.challenge!.kind, 'conta');
  t.do('done', 'p0', { no: 99, ms: 1, value: 0 }); assert.equal(t.s.results.size, 0, 'resposta de outro desafio');
});

test('quem erra perde um chope; se quase ninguém erra, também o último', () => {
  const t = new Table(4).go('intruso'); t.pass(1000); t.answer('p0'); t.pass(500); t.answer('p1'); t.pass(500); t.answer('p2'); assert.equal(t.p.subPhase, 'valendo'); t.pass(300); t.answer('p3');
  assert.deepEqual([t.p.subPhase, t.p.verdict!.losers, t.p.verdict!.best], ['placar', ['p3'], { id: 'p0', ms: 1000 }]); assert.deepEqual(t.left, [3, 3, 3, 2]);
  assert.deepEqual([t.s.points.get('p0'), t.s.points.get('p1'), t.s.points.get('p3')], [POINTS.survive + POINTS.best, POINTS.survive, 0]);
  t.go('conta'); t.answer('p0', false).answer('p1').answer('p2').answer('p3'); assert.deepEqual(t.p.verdict!.losers, ['p0'], 'um erro já paga a conta');
  t.go('quieto'); for (const id of t.ids) t.answer(id); assert.deepEqual([t.p.verdict!.losers, t.p.verdict!.best], [[], null], 'ficar parado não tem último');
});

test('pontaria vale mais que pressa, e o relógio desempata', () => {
  const c = make('encher', 1) as Extract<Challenge, { kind: 'encher' }>;
  const r = (off: number, ms: number) => judge(c, c.line + off, ms).rank; assert.ok(r(1, 5000) < r(2, 100) && r(1, 100) < r(-1, 200));
  assert.equal(isRanked({ kind: 'mandou', who: 'garcom' }), false);
});

test('todos erram: a casa perdoa; sem resposta vale como erro', () => {
  const t = new Table(3).go('conta'); for (const id of t.ids) t.answer(id, false); assert.ok(t.p.verdict!.forgiven); assert.deepEqual(t.left, [3, 3, 3]);
  t.go('mosca'); t.answer('p1'); t.wait(limitFor('mosca', t.s.no) + GRACE_MS - 1); assert.equal(t.p.subPhase, 'valendo'); t.wait(1); assert.deepEqual(t.p.verdict!.losers, ['p0', 'p2']);
});

test('relógio do celular: vale o dele, dentro do que o servidor viu', () => {
  const ms = (claimed: unknown, real: number) => { const t = new Table(2).go('conta'); t.pass(real); t.do('done', 'p0', { no: t.s.no, ms: claimed, value: answer(t.s.challenge) }); return t.s.results.get('p0')!.ms; };
  assert.deepEqual([ms(2600, 3000), ms(0, 3000), ms(-5, 400), ms(9999, 3000), ms('x', 3000)], [2600, 3000 - TRUST_MS, 0, 3000, 3000]);
});

test('uma resposta por pessoa, e quem está fora não joga', () => {
  const t = new Table(3).set([3, 3, 0]).go('conta'); t.answer('p0', false).answer('p0').answer('p2'); assert.deepEqual([...t.s.results], [['p0', { ok: false, rank: Infinity, ms: 0 }]]);
});

test('sobrou um: ganha a rodada, e a próxima começa com todos de pé', () => {
  const t = new Table(3, {}, 3).set([1, 1, 2]).go('conta'); t.answer('p0').answer('p1', false).answer('p2'); assert.deepEqual(t.p.verdict!.out, ['p1']);
  t.go('conta'); t.answer('p0', false).answer('p2'); t.wait(VERDICT_MS); assert.deepEqual([t.p.subPhase, t.p.champions], ['fim', ['p2']]); assert.equal(game.getPhaseScores(t.s)['p2'], 50 + 80 + POINTS.champion);
  t.pass(END_MS); assert.ok(game.isPhaseOver(t.s) && !game.isGameOver(t.s)); t.s = game.nextPhase(t.s); assert.deepEqual([t.p.round, t.p.no, t.left], [2, 1, [3, 3, 3]]); assert.deepEqual(game.getPhaseScores(t.s), { p0: 0, p1: 0, p2: 0 });
});

test('Chato do Bar: um guardanapo por rodada, acertou volta, e na final não vale', () => {
  const t = new Table(5).set([0, 0, 2, 2, 2]);
  assert.ok(game.getPrivateState(t.s, 'p0').canThrow); assert.equal(game.getPrivateState(t.s, 'p2').canThrow, false);
  t.aim('p2', 'p3').aim('p0', 'p1').aim('p0', 'p2').aim('p1', 'p2'); assert.deepEqual([...t.s.throws], [['p0', 'p2']], 'só quem saiu, em quem está de pé, um por rosto');
  t.aim('p0', 'p3').aim('p1', 'p2'); t.go('conta'); assert.equal(game.getPrivateState(t.s, 'p3').napkinFrom, 'Jogador 0'); assert.deepEqual(t.p.thrown, [{ from: 'p0', to: 'p3' }, { from: 'p1', to: 'p2' }]);
  t.answer('p2').answer('p3', false).answer('p4'); assert.deepEqual([t.p.verdict!.back, t.left], [['p0'], [1, 0, 2, 1, 2]]);
  t.wait(VERDICT_MS); assert.equal(game.getPrivateState(t.s, 'p1').canThrow, false, 'já jogou o seu');
  const f = new Table(4).set([0, 1, 0, 1]); assert.equal(game.getPrivateState(f.s, 'p0').canThrow, false);
  const late = new Table(4).set([0, 1, 1, 1]).aim('p0', 'p1'); late.set([0, 1, 1, 0]).go('conta'); assert.deepEqual([late.p.thrown, late.s.spent.size], [[], 0], 'virou final: o guardanapo volta para a mão');
});

test('em grupo: os chopes são do time, ninguém sai, e secar junto desempata', () => {
  const t = new Table(5, { saideiraMode: 'grupo', saideiraLives: 2 }, 3); const [a, b] = t.p.teams!.map((x) => x.ids) as [string[], string[]];
  assert.deepEqual([t.p.pools, a.length, b.length], [[6, 4], 3, 2]); assert.equal(t.p.lives, null);
  t.go('conta'); for (const id of t.ids) t.answer(id, a.includes(id)); assert.deepEqual(t.p.pools, [6, 2]);
  t.go('conta'); for (const id of t.ids) t.answer(id, a.includes(id)); t.wait(VERDICT_MS); assert.deepEqual([t.p.subPhase, t.p.wonBy, t.p.teams!.map((x) => x.score)], ['fim', 0, [100, 0]]);
  for (const [id, pts] of Object.entries(game.getPhaseScores(t.s))) assert.equal(pts, a.includes(id) ? 100 : 0);
  const tie = new Table(4, { saideiraMode: 'grupo' }); const [x, y] = tie.p.teams!.map((q) => q.ids) as [string[], string[]]; tie.s = { ...tie.s, pools: [1, 1] };
  tie.go('conta'); tie.answer(x[0]!).answer(y[0]!).answer(x[1]!, false).answer(y[1]!, false); assert.deepEqual(tie.p.pools, [1, 1]); tie.wait(VERDICT_MS); assert.equal(tie.p.subPhase, 'ordem', 'segue o jogo');
  assert.match(game.refuse!(3, { saideiraMode: 'grupo' })!, /4/);
});

test('sem sinal: erra, mas não segura a mesa', () => {
  const t = new Table(4).go('conta'); t.without('p3'); t.answer('p0').answer('p1').answer('p2'); assert.deepEqual([t.p.subPhase, t.p.verdict!.losers], ['placar', ['p3']]);
});

test('partidas aleatórias: sempre acabam, com alguém de pé e totais certos', () => {
  for (let k = 0; k < 300; k++) {
    const rnd = seed(k + 1), n = 2 + Math.floor(rnd() * 19), rounds = one([1, 3, 5], rnd), skill = rnd();
    const t = new Table(n, { saideiraMode: n >= 4 ? one(['grupo', 'individual'], rnd) : 'individual', saideiraLives: one([2, 3, 5, 99], rnd) }, rounds);
    const total: Record<string, number> = {}; let steps = 0;
    for (;;) {
      assert.ok(++steps < 60_000, `partida ${k} não acaba`);
      const p = t.p;
      assert.ok(p.subPhase !== 'ordem' || p.challenge === null);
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
