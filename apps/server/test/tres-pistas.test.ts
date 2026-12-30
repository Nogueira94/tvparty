import test from 'node:test';
import assert from 'node:assert/strict';
import {
  tresPistasDefinition as game, BONUS_PER_S, CALL_MS, END_MS, FADE_MS, HANDOVER_MS, PREPARE_MS, TIMES_MS, worth,
} from '../src/games/tres-pistas/definition.js';
import { groupSchedule, soloSchedule } from '../src/games/tres-pistas/schedule.js';
import { secretWords } from '../src/games/tres-pistas/words.js';
import { clock, one, players, seed } from './helpers.js';

type S = ReturnType<typeof game.initialize>;
const SOLO = { pistasMode: 'individual' };

class Table {
  s: S; pass = clock(); ids: string[];
  constructor(n = 4, times = 2, settings: Record<string, unknown> = {}) {
    this.ids = players(n).map((p) => p.id);
    this.s = game.initialize(players(n), times, settings);
    this.pass(TIMES_MS); this.tick();
  }
  get p() { return game.getPublicState(this.s); }
  part(id: string | null) { return game.getPrivateState(this.s, id!).part; }
  tick() { this.s = game.tick!(this.s); return this; }
  wait(ms: number) { this.pass(ms); return this.tick(); }
  do(type: string, id = this.p.judgeId!, data: unknown = { wordNo: this.p.wordNo }) { this.s = game.handleAction(this.s, id, { type, data } as never); return this; }
  online(ids: string[]) { this.s = game.setActivePlayers!(this.s, ids); return this; }
  without(...gone: (string | null)[]) { return this.online(this.ids.filter((id) => !gone.includes(id))); }
  team() { return this.p.teams![this.p.turnTeam!].ids; }
  endTurn() { if (this.p.subPhase === 'preparar') this.do('begin'); return this.wait(this.p.totalTimeMs); }
  nextTurn() { this.pass(END_MS); assert.ok(game.isPhaseOver(this.s)); this.s = game.nextPhase(this.s); return this; }
}
const begun = (n = 4, times = 2, settings = {}) => new Table(n, times, settings).do('begin');
const count = (list: string[]) => list.reduce<Record<string, number>>((c, id) => ({ ...c, [id]: (c[id] ?? 0) + 1 }), {});

test('palavras: muitas, sem repetição e curtas o bastante para a TV', () => {
  assert.equal(new Set(secretWords.map((w) => w.toLowerCase())).size, secretWords.length);
  assert.ok(secretWords.length >= 200, `${secretWords.length} palavras`);
  for (const w of secretWords) assert.ok(w.length <= 18 && w === w.trim(), w);
});

test('individual: todos jogam o mesmo tanto, invertem os papéis e mudam de dupla', () => {
  for (let n = 4; n <= 20; n += 2) for (const times of [1, 2, 3]) for (let k = 0; k < 20; k++) {
    seed(n * 100 + times * 10 + k);
    const ids = players(n).map((p) => p.id), list = soloSchedule(ids, times);
    assert.equal(list.length, (n / 2) * times);
    const played = count(list.flatMap((p) => [p.giverId, p.guesserId]));
    for (const id of ids) assert.equal(played[id], times, `${n} pessoas, ${times}x`);
    const pairs = list.map((p) => [p.giverId, p.guesserId].sort().join('|'));
    assert.equal(new Set(pairs).size, pairs.length, `dupla repetida com ${n} pessoas, ${times}x`);
    if (times === 2) for (const id of ids) assert.equal(list.filter((p) => p.giverId === id).length, 1, 'uma vez em cada papel');
  }
});

test('em grupo: dupla do mesmo time, times alternados e todos jogam', () => {
  for (let n = 4; n <= 20; n += 2) for (const times of [1, 2, 3]) {
    const ids = players(n).map((p) => p.id), teams: [string[], string[]] = [ids.slice(0, n / 2), ids.slice(n / 2)];
    const list = groupSchedule(teams, times, 1);
    list.forEach((p, i) => { assert.equal(p.team, i % 2 ? 0 : 1); assert.ok(p.giverId !== p.guesserId && teams[p.team!].includes(p.giverId) && teams[p.team!].includes(p.guesserId)); });
    assert.equal(list.length % 2, 0);
    const played = count(list.flatMap((p) => [p.giverId, p.guesserId]));
    for (const id of ids) assert.ok(played[id]! >= times && played[id]! <= times + 1, `${id} jogou ${played[id]} com ${n} pessoas, ${times}x`);
    if (times >= 2) for (const id of ids) assert.ok(list.some((p) => p.giverId === id) && list.some((p) => p.guesserId === id), 'os dois papéis');
  }
});

test('a palavra só sai quando o mestre começa', () => {
  const t = new Table(6);
  assert.deepEqual([t.p.subPhase, t.p.word, t.p.goal, t.p.totalSkips], ['preparar', null, 10, 3]);
  t.do('begin', t.p.guesserId!); assert.equal(t.p.subPhase, 'preparar', 'só o mestre começa');
  t.do('begin'); assert.equal(t.p.subPhase, 'valendo'); assert.ok(secretWords.includes(t.p.word!)); assert.equal(t.p.totalTimeMs, 60_000);
});

test('quanto mais rápido, mais pontos: de 300 a 100', () => {
  assert.deepEqual([0, 3000, FADE_MS / 2, FADE_MS, 80_000].map(worth), [300, 260, 200, 100, 100]);
  const t = begun();
  t.do('correct'); t.pass(3000); t.do('correct'); t.pass(20_000); t.do('correct');
  assert.deepEqual(t.p.log.map((w) => w.points), [300, 260, 100]);
  assert.equal(t.p.turnPoints, 660);
});

test('em grupo o time soma; no individual, só a dupla, os dois com os mesmos pontos', () => {
  const g = begun(6); const team = g.team(); g.do('correct').endTurn();
  for (const [id, v] of Object.entries(game.getPhaseScores(g.s))) assert.equal(v, team.includes(id) ? 300 : 0);
  assert.equal(g.p.teams![g.p.turnTeam!].score, 300); assert.equal(g.p.scores, null);
  const i = begun(6, 2, SOLO); const pair = [i.p.giverId, i.p.guesserId]; i.do('correct').endTurn();
  for (const [id, v] of Object.entries(game.getPhaseScores(i.s))) assert.equal(v, pair.includes(id) ? 300 : 0);
  assert.deepEqual(i.p.scores, game.getPhaseScores(i.s)); assert.equal(i.p.teams, null);
});

test('bater a meta encerra a rodada e paga o tempo que sobrou', () => {
  const t = begun(4, 2, { pistasWords: 5, pistasTurnMs: 45_000 });
  for (let k = 0; k < 5; k++) { t.pass(3000); t.do('correct'); }
  assert.deepEqual([t.p.subPhase, t.p.right, t.p.word, t.p.bonus, t.p.turnPoints], ['fim_vez', 5, null, 30 * BONUS_PER_S, 5 * 260 + 600]);
  assert.ok(!t.p.log.some((w) => w.result === 'tempo'));
  const s = begun(4, 2, { pistasWords: 5 }); s.do('correct').endTurn(); assert.equal(s.p.bonus, 0, 'sem meta, sem bônus');
});

test('pule: troca a palavra, não conta para a meta e acaba', () => {
  const t = begun(4, 2, { pistasSkips: 1 }); const first = t.p.word;
  t.do('skip'); assert.notEqual(t.p.word, first); assert.deepEqual([t.p.skipsLeft, t.p.right, t.p.turnPoints], [0, 0, 0]);
  const second = t.p.word; t.do('skip'); assert.equal(t.p.word, second, 'sem pule, fica na palavra');
  t.endTurn().nextTurn(); assert.equal(t.p.skipsLeft, 1, 'os pules voltam na próxima rodada');
});

test('desfazer devolve palavra, pontos, pule e o tempo dela, uma vez só', () => {
  const t = begun(); const first = t.p.word;
  t.do('undo'); assert.equal(t.p.word, first, 'nada a desfazer');
  t.pass(3000); t.do('correct'); const second = t.p.word; t.pass(3000); t.do('undo');
  assert.deepEqual([t.p.word, t.p.wordMs, t.p.turnPoints, t.p.canUndo], [first, 6000, 0, false]);
  t.do('skip'); assert.deepEqual([t.p.word, t.p.skipsLeft], [second, 2]);
  t.do('undo'); assert.deepEqual([t.p.word, t.p.skipsLeft, t.p.log.length], [first, 3, 0]);
});

test('toque duplo, atrasado ou de outra pessoa não conta, e lixo não derruba o jogo', () => {
  const t = begun(6); const data = { wordNo: t.p.wordNo };
  t.do('correct', undefined, data).do('correct', undefined, data).do('skip', undefined, data); assert.equal(t.p.log.length, 1);
  const before = t.s;
  for (const id of t.ids) if (id !== t.p.giverId) for (const type of ['correct', 'skip', 'undo', 'begin', 'swap_guesser']) t.do(type, id);
  for (const d of [null, {}, [], 'x', { wordNo: '2' }]) for (const type of ['correct', 'nada', '__proto__', 'begin']) assert.doesNotThrow(() => t.do(type, undefined, d));
  assert.equal(t.s, before);
  t.pass(60_000); t.do('correct'); assert.equal(t.p.log.length, 1, 'depois do tempo não vale');
});

test('opções: só os valores oferecidos', () => {
  const p = (s: Record<string, unknown>) => { const t = begun(4, 2, s).p; return [t.mode, t.goal, t.totalTimeMs, t.totalSkips]; };
  assert.deepEqual(p({ pistasMode: 'individual', pistasWords: 15, pistasTurnMs: 90_000, pistasSkips: 5 }), ['individual', 15, 90_000, 5]);
  assert.deepEqual(p({ pistasMode: 'x', pistasWords: 1, pistasTurnMs: '45000', pistasSkips: 0 }), ['grupo', 10, 60_000, 3]);
});

test('trocar quem senta: colega em grupo; no individual, todos continuam jogando o mesmo tanto', () => {
  const g = new Table(6); const seen = new Set<string>();
  for (let i = 0; i < 4; i++) { seen.add(g.p.guesserId!); g.do('swap_guesser'); assert.ok(g.team().includes(g.p.guesserId!)); assert.notEqual(g.p.guesserId, g.p.giverId); }
  assert.equal(seen.size, 2);
  const duo = new Table(4); assert.equal(duo.p.canSwap, false); const only = duo.p.guesserId; duo.do('swap_guesser'); assert.equal(duo.p.guesserId, only);
  for (let k = 1; k < 60; k++) {
    const rnd = seed(k), t = new Table(8, 2, SOLO);
    while (true) {
      for (let j = Math.floor(rnd() * 5); j > 0; j--) { const was = t.p.guesserId; const can = t.p.canSwap; t.do('swap_guesser'); assert.equal(t.p.guesserId !== was, can); }
      for (const [a, b] of t.p.pairs!) assert.notEqual(a, b);
      const c = count(t.p.pairs!.flat()); for (const id of t.ids) assert.equal(c[id], 2);
      if (game.isGameOver(t.s)) break;
      t.endTurn().nextTurn();
    }
  }
});

test('mestre com o celular dormindo: a dupla troca de papel', () => {
  for (const settings of [{}, SOLO]) {
    const t = new Table(6, 2, settings); const { giverId, guesserId } = t.p;
    t.without(giverId).wait(CALL_MS - 1000); assert.equal(t.p.giverId, giverId);
    t.wait(1000); assert.deepEqual([t.p.giverId, t.p.guesserId], [guesserId, giverId]);
    t.do('begin'); assert.equal(t.p.subPhase, 'valendo');
  }
  const u = begun(6); u.without(u.p.guesserId).wait(20_000); assert.equal(u.p.judgeId, u.p.giverId, 'quem está na cadeira pode dormir');
});

test('a dupla inteira sem sinal: colega em grupo, rodada pulada no individual', () => {
  const g = new Table(6); const { giverId, guesserId } = g.p; g.without(giverId, guesserId).wait(CALL_MS);
  assert.ok(g.p.giverId !== giverId && g.team().includes(g.p.giverId!) && g.p.guesserId === guesserId);
  const i = new Table(6, 2, SOLO); i.without(i.p.giverId, i.p.guesserId).wait(CALL_MS).wait(PREPARE_MS);
  assert.deepEqual([i.p.subPhase, i.p.skipped, i.p.turnPoints], ['fim_vez', true, 0]);
});

test('mestre some no meio: outra pessoa marca, os pontos são da dupla, e ele recebe os botões ao voltar', () => {
  for (const [n, settings] of [[4, {}], [6, {}], [6, SOLO]] as const) {
    const t = begun(n, 2, settings); const { giverId, guesserId } = t.p;
    t.without(giverId).wait(HANDOVER_MS); const judge = t.p.judgeId;
    assert.ok(judge !== giverId && judge !== guesserId); assert.deepEqual([t.p.giverId, t.part(judge)], [giverId, 'juiz']);
    if (n === 6 && !('pistasMode' in settings)) assert.ok(t.team().includes(judge!), 'de preferência um colega');
    t.do('correct'); assert.equal(t.p.right, 1);
    t.online(t.ids).tick(); assert.equal(t.p.judgeId, giverId);
    t.endTurn(); assert.ok(game.getPhaseScores(t.s)[giverId!]! > 0);
  }
});

test('última rodada do individual e quem senta foi embora: alguém presente entra', () => {
  const t = new Table(4, 1, SOLO); t.endTurn().nextTurn(); const gone = t.p.guesserId;
  assert.equal(t.p.canSwap, false); t.without(gone); assert.equal(t.p.canSwap, true);
  t.do('swap_guesser'); assert.ok(![gone, t.p.giverId].includes(t.p.guesserId));
});

test('ninguém toca em Começar: começa sozinho', () => assert.equal(new Table().wait(PREPARE_MS).p.subPhase, 'valendo'));

test('a noite inteira: acabaram as palavras, embaralha de novo sem repetir a última', () => {
  const t = begun(20, 3, { pistasWords: 15, pistasSkips: 5 }); let last = t.p.word, played = 0;
  for (;;) {
    while (t.p.subPhase === 'valendo') { t.do(t.p.skipsLeft ? 'skip' : 'correct'); played++; if (t.p.word) { assert.notEqual(t.p.word, last); last = t.p.word; } }
    if (game.isGameOver(t.s)) break;
    t.nextTurn().do('begin'); last = t.p.word;
  }
  assert.ok(played > secretWords.length, `${played} palavras jogadas`);
});

test('500 partidas aleatórias terminam com o placar certo', () => {
  for (let n = 1; n <= 500; n++) {
    const rnd = seed(n), solo = n % 2 === 0;
    const t = new Table(4 + 2 * Math.floor(rnd() * 9), one([1, 2, 3], rnd), { pistasMode: solo ? 'individual' : 'grupo', pistasTurnMs: one([45_000, 90_000], rnd), pistasWords: one([5, 10, 15], rnd), pistasSkips: one([1, 3, 5], rnd) });
    let steps = 0; const sum: Record<string, number> = {};
    for (;;) {
      assert.ok(++steps < 6000, `semente ${n}: não termina`);
      const p = t.p;
      if (p.subPhase !== 'valendo') assert.equal(p.word, null, `semente ${n}: palavra fora de hora`);
      assert.ok(p.giverId !== p.guesserId && p.judgeId !== p.guesserId && p.skipsLeft >= 0 && p.right <= p.goal, `semente ${n}`);
      t.do(one(['begin', 'correct', 'correct', 'skip', 'undo', 'swap_guesser'], rnd), rnd() < 0.8 ? undefined : one(t.ids, rnd));
      if (rnd() < 0.05) t.online(t.ids.filter(() => rnd() < 0.75));
      t.wait(rnd() * 5000);
      if (!game.isPhaseOver(t.s)) continue;
      for (const [id, v] of Object.entries(game.getPhaseScores(t.s))) sum[id] = (sum[id] ?? 0) + v;
      if (game.isGameOver(t.s)) break;
      t.s = game.nextPhase(t.s);
    }
    if (solo) assert.deepEqual(t.p.scores, sum, `semente ${n}`);
    else for (const team of t.p.teams!) for (const id of team.ids) assert.equal(sum[id], team.score, `semente ${n}`);
  }
});
