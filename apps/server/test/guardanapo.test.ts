import test from 'node:test';
import assert from 'node:assert/strict';
import { CANVAS, ERASER, PEN_WIDTHS, readOp, strokesOf } from '@tv-party-games/shared';
import type { DrawOp } from '@tv-party-games/shared';
import {
  guardanapoDefinition as game, BLANK_MS, CHOOSE_MS, DRAWER_MOST, END_MS, PRIZES, SWAP_MS, TIMES_MS,
} from '../src/games/guardanapo/definition.js';
import { judge } from '../src/games/guardanapo/guess.js';
import { groupSchedule, soloSchedule } from '../src/games/guardanapo/schedule.js';
import { ALL_WORDS, CATEGORIES } from '../src/games/guardanapo/words.js';
import { clock, one, players, seed } from './helpers.js';

type S = ReturnType<typeof game.initialize>;
const TEAMS = { guardanapoMode: 'grupo' };
const LINE: DrawOp = { t: 'line', c: 0, w: 7, p: [10, 10, 50, 50] };

class Table {
  s: S; pass = clock(); ids: string[];
  constructor(n = 4, times = 1, settings: Record<string, unknown> = {}) {
    this.ids = players(n).map((p) => p.id);
    this.s = game.initialize(players(n), times, settings);
    if (this.p.subPhase === 'times') this.wait(TIMES_MS);
  }
  get p() { return game.getPublicState(this.s); }
  get drawer() { return this.p.drawerId!; }
  get word() { return game.getPrivateState(this.s, this.drawer).word!; }
  get others() { return this.ids.filter((id) => id !== this.drawer); }
  tick() { this.s = game.tick!(this.s); return this; }
  wait(ms: number) { this.pass(ms); return this.tick(); }
  do(type: string, id: string, data: unknown) { this.s = game.handleAction(this.s, id, { type, data } as never); return this; }
  choose(index = 0) { return this.do('choose', this.drawer, { index }); }
  guess(id: string, text = this.word) { return this.do('guess', id, { text }); }
  draw(ops: unknown = [LINE], from = this.count, id = this.drawer, turn = this.p.turn) {
    const r = game.draw!(this.s, id, { turn, from, ops }); this.s = r.state; return r;
  }
  get count() { return game.getDrawing!(this.s)!.ops.length; }
  without(...gone: string[]) { this.s = game.setActivePlayers!(this.s, this.ids.filter((id) => !gone.includes(id))); return this; }
  nextTurn() { this.pass(END_MS); assert.ok(game.isPhaseOver(this.s)); this.s = game.nextPhase(this.s); return this; }
}
const begun = (n = 4, times = 1, settings = {}) => new Table(n, times, settings).choose();
const count = (list: string[]) => list.reduce<Record<string, number>>((c, id) => ({ ...c, [id]: (c[id] ?? 0) + 1 }), {});

test('palavras: muitas por categoria, sem repetição, curtas o bastante e com resposta possível', () => {
  assert.equal(new Set(CATEGORIES.map((c) => c.id)).size, CATEGORIES.length);
  for (const c of CATEGORIES) {
    const own = ALL_WORDS.filter((w) => w.category === c);
    assert.ok(own.length >= 45, `${c.label}: ${own.length}`);
    assert.equal(new Set(own.map((w) => w.text.toLowerCase())).size, own.length, `${c.label} repete`);
  }
  for (const w of ALL_WORDS) {
    assert.ok(w.text.length <= 32 && w.text === w.text.trim(), w.text);
    for (const a of w.answers) assert.equal(judge(a, w.answers), 'certo', a);
  }
});

test('palpites: perdoa acento, artigo, hífen e plural, mas não troca de palavra', () => {
  const says = (text: string, ...answers: string[]) => judge(text, answers);
  for (const t of ['guarda chuva', 'O GUARDA-CHUVA', 'guardachuva', 'guarda-chuvas', 'sombrinha', ' guarda  chuva! ']) assert.equal(says(t, 'guarda-chuva', 'sombrinha'), 'certo', t);
  assert.equal(says('maca', 'maçã'), 'certo');
  assert.equal(says('ET', 'E.T.'), 'certo');
  assert.equal(says('cachoro', 'cachorro'), 'quase');
  assert.equal(says('camelo', 'cabelo'), 'quase');
  assert.equal(says('cachorro', 'cachorro-quente'), 'quase');
  assert.equal(says('gato', 'girafa'), 'errado');
  assert.equal(says('rua', 'lua'), 'errado', 'palavra curta: uma letra muda tudo');
  for (const t of ['', '  ', '!!!', 'o', '😀']) assert.equal(says(t, 'ovo'), 'errado', JSON.stringify(t));
});

test('desenho: só aceita operações válidas', () => {
  assert.deepEqual(readOp({ ...LINE, extra: 1 }), LINE);
  assert.ok(readOp({ t: 'line', c: ERASER, w: PEN_WIDTHS[2], p: [0, CANVAS] }));
  const bad = [null, 7, 'line', {}, { t: 'x' }, { ...LINE, c: -1 }, { ...LINE, c: ERASER + 1 }, { ...LINE, w: 4 }, { ...LINE, p: [1] }, { ...LINE, p: [] },
    { ...LINE, p: [1, CANVAS + 1] }, { ...LINE, p: [1.5, 2] }, { ...LINE, p: ['1', 2] }, { ...LINE, p: 'ab' }, { t: 'more' }, { t: 'more', p: Array(5000).fill(1) }];
  for (const b of bad) assert.equal(readOp(b), null, JSON.stringify(b)?.slice(0, 60));
});

test('desenho: desfazer volta o traço e também volta o limpar', () => {
  const a = LINE, b: DrawOp = { ...LINE, c: 3 };
  assert.deepEqual(strokesOf([a, { t: 'more', p: [60, 60] }]).map((s) => s.p), [[10, 10, 50, 50, 60, 60]]);
  assert.deepEqual(strokesOf([a, b, { t: 'undo' }]).map((s) => s.c), [0]);
  assert.deepEqual(strokesOf([a, { t: 'clear' }]), []);
  assert.deepEqual(strokesOf([a, { t: 'clear' }, b]).map((s) => s.c), [3]);
  assert.deepEqual(strokesOf([a, b, { t: 'clear' }, { t: 'undo' }]).map((s) => s.c), [0, 3]);
  assert.deepEqual(strokesOf([{ t: 'undo' }, { t: 'more', p: [1, 1] }]), []);
  assert.deepEqual(strokesOf([a, b, { t: 'undo' }, { t: 'more', p: [1, 1] }]).map((s) => s.p.length), [4], 'depois de desfazer não há traço aberto');
  assert.deepEqual(a.t === 'line' && a.p, [10, 10, 50, 50], 'não mexe nas operações');
});

test('canal do desenho: pacote perdido, repetido, de outra pessoa ou de outra rodada', () => {
  const t = begun();
  assert.deepEqual([t.draw([LINE, LINE]).ok, t.count], [true, 2]);
  assert.deepEqual([t.draw([LINE], 3).ok, t.draw([LINE], 3).count, t.count], [false, 2, 2], 'faltou um pedaço');
  assert.deepEqual([t.draw([LINE, LINE, { t: 'undo' }], 1).ok, t.count], [true, 4], 'o que já tinha não entra de novo');
  assert.deepEqual([t.draw([LINE], 0).ok, t.count], [true, 4], 'tudo repetido');
  assert.equal(t.draw([LINE], 4, t.others[0]!).ok, false);
  assert.equal(t.draw([LINE], 4, t.drawer, 1).ok, false);
  assert.equal(t.draw([LINE, { t: 'nada' }]).ok, false); assert.equal(t.count, 4);
  for (const junk of [null, 5, 'x', {}]) assert.equal(game.draw!(t.s, t.drawer, junk).ok, false);
  const big: DrawOp = { t: 'line', c: 0, w: 3, p: Array(4000).fill(5) };
  let full = false; for (let k = 0; k < 40 && !full; k++) full = !!t.draw([big]).full;
  assert.ok(full, 'o papel tem fim'); assert.ok(t.draw([{ t: 'clear' }]).ok);
});

test('ordem de quem desenha: todos igual, sem repetir em seguida, times alternados', () => {
  for (let n = 3; n <= 20; n++) for (const times of [1, 2, 3]) {
    const ids = players(n).map((p) => p.id), solo = soloSchedule(ids, times).map((t) => t.drawerId);
    for (const id of ids) assert.equal(count(solo)[id], times);
    solo.forEach((id, i) => assert.notEqual(id, solo[i + 1]));
    if (n < 4) continue;
    const teams: [string[], string[]] = [ids.filter((_, i) => i % 2 === 0), ids.filter((_, i) => i % 2)];
    const list = groupSchedule(teams, times, 1);
    list.forEach((t, i) => { assert.equal(t.team, i % 2 ? 0 : 1); assert.ok(teams[t.team!].includes(t.drawerId)); });
    assert.equal(list.length % 2, 0, 'os times desenham o mesmo tanto');
    for (const id of ids) assert.ok(count(list.map((t) => t.drawerId))[id]! >= times);
  }
});

test('escolha: três categorias quando misturadas, uma só quando pedida, e a palavra é secreta', () => {
  const t = new Table(5);
  const words = game.getPrivateState(t.s, t.drawer).words!;
  assert.equal(new Set(words.map((w) => w.category)).size, 3);
  assert.equal(t.p.category, null);
  t.do('choose', t.others[0]!, { index: 1 }); assert.equal(t.p.subPhase, 'escolha', 'só quem desenha escolhe');
  for (const index of [3, -1, 0.5, '0', null]) t.do('choose', t.drawer, { index }); assert.equal(t.p.subPhase, 'escolha');
  t.choose(2); assert.equal(t.word, words[2]!.text); assert.equal(t.p.category, words[2]!.category);
  for (const id of t.others) assert.deepEqual([game.getPrivateState(t.s, id).word, game.getPrivateState(t.s, id).words], [null, null]);
  assert.equal(t.p.word, null); assert.ok(!JSON.stringify(t.p).includes(t.word), 'nem no estado público');
  const food = new Table(5, 1, { guardanapoCategory: 'comida' });
  assert.equal(food.p.category, 'Comes e bebes');
  assert.ok(game.getPrivateState(food.s, food.drawer).words!.every((w) => w.category === 'Comes e bebes'));
  food.wait(CHOOSE_MS); assert.equal(food.p.subPhase, 'desenho', 'sem escolha, vai a primeira');
});

test('uma categoria só aguenta a noite inteira sem repetir palavra cedo demais', () => {
  const t = new Table(20, 3, { guardanapoCategory: 'profissoes' }); const seen: string[] = [];
  for (let k = 0; k < 60; k++) {
    assert.equal(game.getPrivateState(t.s, t.drawer).words!.length, 3);
    t.choose(k % 3); assert.ok(!seen.slice(-18).includes(t.word), `${t.word} voltou cedo`); seen.push(t.word);
    t.wait(t.p.totalTimeMs); if (k < 59) t.nextTurn();
  }
  assert.ok(game.isGameOver(t.s));
});

test('pontos: por ordem para quem acerta, por tempo e quantidade para quem desenha', () => {
  const t = begun(5); t.draw(); const [a, b, c, d] = t.others as [string, string, string, string];
  t.guess(a, 'nada a ver'); t.guess(a); assert.equal(t.p.drawerPoints, Math.round(DRAWER_MOST / 4 / 10) * 10, 'na hora: a parte inteira');
  t.guess(a); assert.equal(t.p.hits.length, 1, 'não acerta duas vezes');
  t.wait(45_000).guess(b); t.guess(t.drawer); assert.equal(t.p.hits.length, 2, 'quem desenha não adivinha');
  t.wait(44_900).guess(c);
  assert.deepEqual(t.p.hits, [{ id: a, points: PRIZES[0] }, { id: b, points: PRIZES[1] }, { id: c, points: PRIZES[2] }]);
  assert.equal(t.p.subPhase, 'desenho'); t.wait(100); assert.equal(t.p.subPhase, 'fim');
  t.guess(d); assert.equal(t.p.hits.length, 3, 'tarde demais');
  const drew = Math.round((300 * (1 + 0.7 + 0.4)) / 4 / 10) * 10; assert.equal(t.p.drawerPoints, drew);
  assert.deepEqual(game.getPhaseScores(t.s), { [t.drawer]: drew, [a]: 300, [b]: 250, [c]: 220, [d]: 0 });
  assert.deepEqual(t.p.scores, game.getPhaseScores(t.s)); assert.equal(t.p.word, t.word);
  const all = begun(20); for (const id of all.others) all.guess(id);
  assert.equal(all.p.subPhase, 'fim', 'todos acertaram: acaba na hora'); assert.equal(all.p.drawerPoints, DRAWER_MOST);
  assert.deepEqual(all.p.hits.slice(8).map((h) => h.points), Array(11).fill(100));
});

test('em grupo: contam os melhores de cada time, na mesma quantidade', () => {
  for (const n of [4, 5, 7, 20]) for (let k = 0; k < 10; k++) {
    seed(n * 10 + k); const t = begun(n, 1, TEAMS); const { turnTeam } = t.p, teams = t.p.teams!;
    const size = ([0, 1] as const).map((i) => teams[i].ids.filter((id) => id !== t.drawer).length);
    assert.equal(t.p.counted, Math.min(...size)); assert.ok(t.p.counted >= 1);
    for (const id of t.others) t.guess(id);
    const best = (i: 0 | 1) => t.p.hits.filter((h) => teams[i].ids.includes(h.id)).slice(0, t.p.counted).reduce((sum, h) => sum + h.points, 0) + (turnTeam === i ? 300 : 0);
    assert.deepEqual(t.p.teamPoints, [best(0), best(1)]); assert.deepEqual(t.p.teams!.map((x) => x.score), [best(0), best(1)]);
    for (const id of t.ids) assert.equal(game.getPhaseScores(t.s)[id], t.p.teamPoints![teams[0].ids.includes(id) ? 0 : 1]);
  }
  assert.match(game.refuse!(3, TEAMS)!, /4/); assert.equal(game.refuse!(4, TEAMS), null); assert.equal(game.refuse!(3, {}), null);
  assert.equal(new Table(3, 1, TEAMS).p.mode, 'individual', 'saiu gente na contagem');
});

test('palpites errados aparecem na TV; os quase certos, só para o dono', () => {
  const t = begun(4); const [a, b] = t.others as [string, string];
  t.s = { ...t.s, word: ALL_WORDS.find((w) => w.text === 'elefante')! };
  t.guess(a, 'elefant'); assert.equal(t.p.wrong.length, 0); assert.equal(game.getPrivateState(t.s, a).lastGuess!.close, true);
  assert.equal(game.getPrivateState(t.s, b).lastGuess, null);
  for (let k = 0; k < 9; k++) t.guess(b, `bicho ${k} ${'x'.repeat(80)}`);
  assert.equal(t.p.wrong.length, 6); assert.ok(t.p.wrong.every((w) => w.text.length <= 40));
  for (const text of ['', '   ', null, 7, {}]) t.do('guess', b, { text }); t.do('guess', b, null); assert.equal(t.p.wrong.at(-1)!.text.slice(0, 7), 'bicho 8');
});

test('dicas: primeira letra na metade, outra em três quartos, e pontuação sempre à vista', () => {
  const at = (text: string) => {
    const t = begun(4); t.s = { ...t.s, word: { ...ALL_WORDS[0]!, text, answers: [text] } };
    const seen = [t.p.mask]; for (const ms of [44_900, 100, 22_500]) seen.push(t.wait(ms).p.mask); return seen as string[];
  };
  const [none, still, first, second] = at('guarda-chuva') as [string, string, string, string];
  assert.deepEqual([none, still, first], ['______-_____', '______-_____', 'g_____-_____']);
  assert.equal([...second].filter((ch) => ch === '_').length, 9);
  assert.equal(at('lua')[3], 'l__', 'palavra curta só ganha uma');
  assert.equal(at('E.T.')[0], '_._.');
});

test('quem ia desenhar sumiu: troca de vez, ou pula se não há ninguém', () => {
  const t = new Table(4); const gone = t.drawer; t.without(gone).wait(SWAP_MS - 100); assert.equal(t.drawer, gone);
  t.wait(100); assert.notEqual(t.drawer, gone); assert.equal(t.p.subPhase, 'escolha');
  assert.equal(t.s.schedule.filter((x) => x.drawerId === gone).length, 1, 'continua com a vez dela mais tarde');
  const g = new Table(6, 1, TEAMS); const team = g.p.turnTeam!; g.without(g.drawer).wait(SWAP_MS); assert.equal(g.p.turnTeam, team); assert.ok(g.p.teams![team].ids.includes(g.drawer));
  const last = new Table(3); last.s = { ...last.s, turn: 2 }; last.without(last.drawer).wait(SWAP_MS);
  assert.deepEqual([last.p.subPhase, last.p.skipped, last.p.word], ['fim', true, null]);
});

test('queda no meio do desenho: em branco pula, com desenho continua, e ninguém trava a rodada', () => {
  const blank = begun(4); blank.without(blank.drawer).wait(BLANK_MS); assert.deepEqual([blank.p.subPhase, blank.p.skipped], ['fim', true]);
  const drawn = begun(4); drawn.draw(); drawn.without(drawn.drawer).wait(BLANK_MS); assert.equal(drawn.p.subPhase, 'desenho');
  const [a, b, c] = drawn.others as [string, string, string]; drawn.guess(a).guess(b); assert.equal(drawn.p.subPhase, 'desenho');
  drawn.without(drawn.drawer, c); assert.equal(drawn.p.subPhase, 'fim', 'só faltava quem caiu');
  const alone = begun(3); alone.without(...alone.others); assert.equal(alone.p.subPhase, 'desenho', 'espera alguém voltar');
});

test('galeria: um guardanapo por desenho, sem os brancos nem o que foi apagado', () => {
  const t = begun(3); t.draw([LINE, { ...LINE, c: 2 }, { t: 'undo' }]); t.guess(t.others[0]!); t.wait(90_000);
  const first = { who: t.drawer, word: t.word };
  t.nextTurn().choose(); t.wait(90_000); t.nextTurn().choose(); t.draw([LINE, { t: 'clear' }]); t.wait(90_000);
  const g = game.getGallery!(t.s); assert.equal(g.length, 1);
  assert.deepEqual([g[0]!.playerId, g[0]!.word, g[0]!.hits, g[0]!.strokes.length], [first.who, first.word, 1, 1]);
});

test('partidas aleatórias: sempre acabam, os totais batem e a palavra nunca vaza', () => {
  for (let k = 0; k < 250; k++) {
    const rnd = seed(k + 1), n = 3 + Math.floor(rnd() * 18), times = 1 + Math.floor(rnd() * 3);
    const t = new Table(n, times, { guardanapoMode: one(['grupo', 'individual'], rnd), guardanapoTurnMs: one([60_000, 90_000, 120_000, 5], rnd), guardanapoCategory: one([...CATEGORIES.map((c) => c.id), undefined], rnd) });
    const total: Record<string, number> = {}; let steps = 0;
    for (;;) {
      assert.ok(++steps < 20_000, `partida ${k} não acaba`);
      const p = t.p;
      if (p.subPhase === 'desenho') {
        const secret = t.s.word!.text;
        assert.ok(p.word === null && p.mask!.length === secret.length && p.mask!.includes('_'));
        for (const id of t.others) if (!p.hits.some((h) => h.id === id)) assert.equal(game.getPrivateState(t.s, id).word, null);
      }
      if (game.isPhaseOver(t.s)) {
        for (const [id, pts] of Object.entries(game.getPhaseScores(t.s))) { assert.ok(Number.isInteger(pts) && pts >= 0); total[id] = (total[id] ?? 0) + pts; }
        if (game.isGameOver(t.s)) break;
        t.s = game.nextPhase(t.s); continue;
      }
      const id = one(t.ids, rnd), dice = rnd();
      if (dice < 0.25) t.choose(Math.floor(rnd() * 3));
      else if (dice < 0.5) t.guess(id, rnd() < 0.5 ? t.s.word?.text ?? 'x' : 'nada');
      else if (dice < 0.6) t.draw([rnd() < 0.8 ? LINE : { t: 'undo' }]);
      else if (dice < 0.65) t.without(...t.ids.filter(() => rnd() < 0.3));
      else if (dice < 0.7) t.without();
      else t.wait(Math.floor(rnd() * 12_000));
    }
    const p = t.p;
    if (p.teams) for (const team of p.teams) for (const id of team.ids) assert.equal(total[id], team.score);
    else assert.deepEqual(total, p.scores);
  }
});
