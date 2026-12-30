import test from 'node:test';
import assert from 'node:assert/strict';
import {
  aldeiaDormeDefinition as game, dealRoles, GONE_MS, MAX_NIGHTS, PHASE_MS, WIN_POINTS,
} from '../src/games/aldeia-dorme/definition.js';
import type { AldeiaRole, AldeiaSubPhase } from '../src/games/aldeia-dorme/definition.js';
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
  who(role: AldeiaRole, k = 0) { return this.ids.filter((id) => priv(this.s, id).myRole === role)[k]!; }
  do(id: string, type: string, data: unknown = {}) { this.s = act(this.s, id, type, data); return this; }
  tick() { this.s = game.tick!(this.s); return this; }
  /** Let the clock run out on the current phase. */
  expire() { this.pass(this.p.totalTimeMs); return this.tick(); }
  at(phase: AldeiaSubPhase) { assert.equal(this.p.subPhase, phase); return this; }
  allReady() { for (const id of this.p.aliveIds) this.do(id, 'ready'); return this.tick(); }
  night(victim: string | null) {
    this.at('noite');
    for (const id of this.p.aliveIds) if (priv(this.s, id).myRole === 'lobo' && victim) this.do(id, 'pick', { targetId: victim });
    return this.expire();
  }
  vote(target: string | null) {
    this.at('votacao');
    for (const id of this.p.aliveIds) this.do(id, 'vote', { targetId: id === target ? null : target });
    return this.tick();
  }
}
const start = (n: number, settings = {}) => new Table(n, settings).allReady().at('noite');

test('papéis por número de jogadores', () => {
  const count = (n: number) => dealRoles(n).reduce<Record<string, number>>((a, r) => ({ ...a, [r]: (a[r] ?? 0) + 1 }), {});
  assert.deepEqual(count(5), { lobo: 1, cacador: 1, cartomante: 1, bobo: 1, aldeao: 1 });
  for (let n = 5; n <= 16; n++) {
    const c = count(n);
    assert.equal(dealRoles(n).length, n);
    assert.equal(c['lobo'], n >= 12 ? 3 : n >= 8 ? 2 : 1);
    assert.ok(c['lobo']! * 2 < n - 1, 'os lobos nunca começam perto de vencer');
  }
});

test('lobos matam, a aldeia vota e vence', () => {
  const t = start(7);
  const wolf = t.who('lobo'), v = t.who('aldeao');
  t.night(v).at('anuncio');
  assert.deepEqual([t.p.news?.cause, t.p.news?.victim?.id, t.p.news?.victim?.role], ['lobos', v, 'aldeao']);
  t.expire().at('debate').allReady().vote(wolf).at('anuncio');
  assert.equal(t.p.news?.victim?.role, 'lobo');
  t.expire().at('fim');
  assert.equal(t.p.winner, 'aldeia');
  const scores = game.getPhaseScores(t.s);
  assert.equal(scores[v], WIN_POINTS, 'morto também ganha com o time');
  assert.deepEqual([scores[wolf], scores[t.who('bobo')]], [0, 0]);
  assert.equal(game.isPhaseOver(t.s), false);
  t.pass(PHASE_MS.fim);
  assert.equal(game.isPhaseOver(t.s), true);
});

test('bobo da corte vence e acaba o jogo: no voto, pelos lobos e no tiro', () => {
  const a = start(7); a.night(null).expire().allReady().vote(a.who('bobo')).expire().at('fim');
  const b = start(7); b.night(b.who('bobo')).expire().at('fim');
  const c = start(7); c.night(c.who('cacador')).expire().at('cacador').do(c.who('cacador'), 'shoot', { targetId: c.who('bobo') }).at('anuncio').expire().at('fim');
  for (const t of [a, b, c]) {
    assert.equal(t.p.winner, 'bobo');
    const scores = game.getPhaseScores(t.s);
    assert.deepEqual(Object.entries(scores).filter(([, n]) => n > 0), [[t.who('bobo'), WIN_POINTS]]);
  }
});

test('lobos vencem quando empatam em número', () => {
  const t = start(5);
  t.night(t.who('aldeao')).expire().allReady().vote(t.who('cartomante')).expire().at('noite');
  assert.equal(t.p.aliveIds.length, 3);
  t.night(t.who('cacador')).expire().at('cacador').expire().at('anuncio').expire().at('fim');
  assert.equal(t.p.winner, 'lobos');
});

test('caçador: atira ao morrer de noite ou no voto, e o jogo segue do ponto certo', () => {
  const t = start(9);
  const h = t.who('cacador'), v = t.who('aldeao');
  t.night(h).expire().at('cacador');
  assert.equal(t.p.hunterId, h);
  const before = t.s;
  t.do(v, 'shoot', { targetId: h }); assert.equal(t.s, before, 'só o caçador atira');
  t.do(h, 'shoot', { targetId: h }); assert.equal(t.s, before, 'não em quem já morreu');
  t.do(h, 'shoot', { targetId: v }).at('anuncio');
  assert.deepEqual([t.p.news?.cause, t.p.news?.victim?.id], ['tiro', v]);
  t.expire().at('debate');

  const u = start(9); const h2 = u.who('cacador');
  u.night(null).expire().allReady().vote(h2).expire().at('cacador').do(h2, 'shoot', { targetId: u.who('lobo') }).expire().at('noite');
  assert.equal(u.p.night, 2);

  const x = start(9); const h3 = x.who('cacador');
  x.night(h3).expire().do(h3, 'shoot', { targetId: null }).at('anuncio');
  assert.equal(x.p.news?.victim, null, 'pode poupar todo mundo');
});

test('caçador leva o último lobo: a aldeia vence', () => {
  const t = start(5); const h = t.who('cacador');
  t.night(h).expire().do(h, 'shoot', { targetId: t.who('lobo') }).expire().at('fim');
  assert.equal(t.p.winner, 'aldeia');
});

test('cartomante fala com os mortos, que podem mentir', () => {
  const t = start(9);
  const c = t.who('cartomante'), wolf = t.who('lobo'), v1 = t.who('aldeao', 0), v2 = t.who('aldeao', 1);
  t.do(c, 'pick', { targetId: wolf }).night(v1).at('anuncio');
  assert.equal(priv(t.s, c).readings.length, 0, 'sem mortos na primeira noite, sem resposta');
  t.expire().allReady().vote(null).expire().at('noite');
  t.do(c, 'pick', { targetId: wolf }).night(v2).at('espiritos');
  assert.deepEqual(priv(t.s, v1).spiritQuestion?.targetId, wolf);
  assert.equal(priv(t.s, c).spiritQuestion, null);
  const before = t.s; t.do(c, 'answer', { yes: true }); assert.equal(t.s, before, 'vivo não responde');
  t.do(v1, 'answer', { yes: false }).tick().at('anuncio');
  assert.deepEqual(priv(t.s, c).readings, [{ targetId: wolf, targetName: `Jogador ${wolf.slice(1)}`, yes: 0, no: 1 }]);
  for (const id of t.ids) if (id !== c) assert.deepEqual(priv(t.s, id).readings, []);
});

test('sem cartomante viva, a noite não passa pelos espíritos', () => {
  const t = start(9);
  t.night(t.who('cartomante')).expire().allReady().vote(null).expire().night(t.who('aldeao')).at('anuncio');
});

test('votação: empate, ninguém e voto trocado', () => {
  const t = start(7); t.night(null).expire().allReady().at('votacao');
  const [a, b] = t.p.aliveIds as [string, string];
  t.do(a, 'vote', { targetId: b }).do(b, 'vote', { targetId: a }).expire().at('anuncio');
  assert.equal(t.p.news?.victim, null);
  assert.deepEqual(t.p.news?.votes, { [a]: b, [b]: a });
  t.expire().night(null).expire().allReady();
  t.do(a, 'vote', { targetId: b }).do(a, 'vote', { targetId: null });
  assert.equal(t.p.news?.votes ?? null, null, 'nada aparece antes da apuração');
  assert.ok(!JSON.stringify(t.p).includes('"votes":{'));
  t.expire(); assert.equal(t.p.news?.victim, null);
});

test('noite: lobos divididos usam o relógio todo; unidos, a noite acaba quando todos escolhem', () => {
  const t = start(9);
  const [w1, w2] = [t.who('lobo', 0), t.who('lobo', 1)], [v1, v2] = [t.who('aldeao', 0), t.who('aldeao', 1)];
  for (const id of t.ids) if (id !== w1 && id !== w2) t.do(id, 'pick', { targetId: w1 });
  t.do(w1, 'pick', { targetId: v1 }).do(w2, 'pick', { targetId: v2 }).tick().at('noite');
  assert.deepEqual(priv(t.s, w1).packPicks, { [w2]: v2 });
  assert.deepEqual(priv(t.s, v1).packPicks, {});
  const before = t.s; t.do(w1, 'pick', { targetId: w2 }); assert.equal(t.s, before, 'lobo não ataca lobo');
  t.do(w2, 'pick', { targetId: v1 }).tick().at('anuncio');
  assert.equal(t.p.news?.victim?.id, v1);
});

test('sem sinal: a mesa espera um pouco e segue; duas noites fora, foi embora', () => {
  const t = start(7);
  const lost = t.who('bobo'), rest = t.ids.filter((id) => id !== lost);
  t.s = game.setActivePlayers!(t.s, rest);
  t.night(null).at('anuncio'); assert.equal(t.p.news?.gone.length, 0);
  t.expire().at('debate');
  for (const id of rest) t.do(id, 'ready');
  assert.ok(GONE_MS < PHASE_MS.noite); t.tick().at('votacao');
  for (const id of rest) t.do(id, 'vote', { targetId: null });
  t.tick().expire().night(null).at('anuncio');
  assert.deepEqual(t.p.news?.gone.map((x) => x.id), [lost]);
  t.expire(); assert.notEqual(t.p.winner, 'bobo', 'ir embora não é morrer');
});

test('voltar a tempo zera a contagem', () => {
  const t = start(7); const x = t.who('aldeao'), rest = t.ids.filter((id) => id !== x);
  t.s = game.setActivePlayers!(t.s, rest); t.night(null);
  t.s = game.setActivePlayers!(t.s, t.ids); t.s = game.setActivePlayers!(t.s, rest);
  t.expire().allReady().vote(null).expire().night(null);
  assert.equal(t.p.news?.gone.length, 0);
});

test('mesa parada termina na última noite', () => {
  const t = new Table(5);
  let steps = 0;
  while (t.p.subPhase !== 'fim') { assert.ok(++steps < 200); t.expire(); }
  assert.deepEqual([t.p.night, t.p.winner], [MAX_NIGHTS, 'lobos']);
});

test('tempo de debate: só os valores oferecidos', () => {
  for (const [ask, got] of [[60_000, 60_000], [180_000, 180_000], [1, 120_000], ['x', 120_000], [undefined, 120_000]] as const) {
    const t = start(5, { aldeiaDebateMs: ask }); t.night(null).expire().at('debate');
    assert.equal(t.p.totalTimeMs, got);
  }
});

test('500 partidas aleatórias: terminam, têm vencedor certo e não vazam segredos', () => {
  const wins: Record<string, number> = {};
  for (let n = 1; n <= 500; n++) {
    const rnd = seed(n), t = new Table(5 + Math.floor(rnd() * 12));
    const flaky = rnd() < 0.3;
    let steps = 0;
    while (t.p.subPhase !== 'fim') {
      assert.ok(++steps < 6000, `semente ${n}: não termina`);
      const p = t.p, alive = new Set(p.aliveIds);
      // Public: only roles of the dead, no picks, no early votes
      const text = JSON.stringify({ ...p, dead: [], news: null, counts: null });
      assert.ok(!/"role"|lobo|cartomante|bobo|readings|picks/.test(text), `semente ${n}: vazou ${text}`);
      assert.equal(p.everyone, null);
      for (const d of p.dead) assert.ok(!alive.has(d.id));
      if (p.subPhase !== 'anuncio') assert.ok(p.subPhase !== 'votacao' || !p.news || p.news.votes === null || p.news.cause !== 'voto', 'votos antigos');
      for (const id of t.ids) {
        const me = priv(t.s, id);
        assert.equal(me.alive, alive.has(id));
        if (me.alive) assert.equal(me.allRoles, null);
        if (me.myRole !== 'lobo') assert.deepEqual([me.pack, me.packPicks], [[], {}]);
        if (me.myRole !== 'cartomante') assert.deepEqual(me.readings, []);
      }
      const id = one(t.ids, rnd), targetId = rnd() < 0.1 ? null : one(t.ids, rnd);
      t.do(id, one(['ready', 'pick', 'answer', 'shoot', 'vote', 'lixo'], rnd), one([{ targetId }, { targetId }, { yes: rnd() < 0.5 }, {}, { targetId: 7 }], rnd));
      if (flaky && rnd() < 0.02) t.s = game.setActivePlayers!(t.s, t.ids.filter(() => rnd() < 0.7));
      t.pass(rnd() * 2500); t.tick();
    }
    const { winner, everyone, aliveIds, dead } = t.p;
    assert.equal(aliveIds.length + dead.length, t.ids.length);
    const left = everyone!.filter((f) => aliveIds.includes(f.id));
    const pack = left.filter((f) => f.role === 'lobo').length;
    if (winner === 'aldeia') assert.equal(pack, 0);
    if (winner === 'lobos') assert.ok(pack * 2 >= left.length || t.p.night === MAX_NIGHTS);
    if (winner === 'bobo') assert.equal(t.p.news?.victim?.role, 'bobo');
    wins[winner!] = (wins[winner!] ?? 0) + 1;
    assert.ok(Object.values(game.getPhaseScores(t.s)).some((x) => x === WIN_POINTS));
  }
  for (const w of ['aldeia', 'lobos', 'bobo']) assert.ok((wins[w] ?? 0) > 10, `${w}: ${wins[w]}`);
});
