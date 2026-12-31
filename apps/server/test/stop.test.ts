import test from 'node:test';
import assert from 'node:assert/strict';
import { startsWithLetter, STOP_MAX_ACCUSED, STOP_THEMES } from '@tv-party-games/shared';
import type { StopCard, StopThemeId } from '@tv-party-games/shared';
import { deal } from '../src/content/deck.js';
import {
  stopDefinition as game, ACCUSE_MS, ANSWER_OPTIONS_MS, AWAY_MS, chooseRounds, DEFAULT_ANSWER_MS, GRACE_MS, groupAnswers, majority, readAnswer, REVIEW_LEAST_MS, REVIEW_MS, SPIN_MS, VERDICT_MS, VOTE_MS,
} from '../src/games/stop/definition.js';
import { CARDS, cardsDeck } from '../src/games/stop/cards.js';
import { plainKey, sameAnswer, slips } from '../src/games/stop/similar.js';
import { clock, one, players, seed } from './helpers.js';

const FRUIT = { theme: 'foods' as StopThemeId, letter: 'A', words: ['Abacate', 'Abacaxi', 'Alface', 'Açaí', 'Amora', 'Ameixa'] };

class Table {
  s: ReturnType<typeof game.initialize>; pass = clock(); ids: string[];
  /** Straight to writing, always foods with A, unless told otherwise. */
  constructor(n = 4, rounds = 6, settings: Record<string, unknown> = {}, card = FRUIT) {
    this.ids = players(n).map((p) => p.id);
    this.s = game.initialize(players(n), rounds, settings);
    this.s = { ...this.s, rounds: this.s.rounds.map(() => card) };
    this.wait(SPIN_MS);
  }
  get p() { return game.getPublicState(this.s); }
  get cards(): StopCard[] { return this.p.cards!; }
  get points() { const p = game.getPhaseScores(this.s); return this.ids.map((id) => p[id]); }
  mine(i: number) { return game.getPrivateState(this.s, this.ids[i]!); }
  wait(ms: number) { this.pass(ms); this.s = game.tick!(this.s); return this; }
  do(type: string, i: number, data: unknown = {}) { this.s = game.handleAction(this.s, this.ids[i] ?? 'stranger', { type, data } as never); return this; }
  write(i: number, text: unknown, done: unknown = true) { return this.do('answer', i, { text, done }); }
  all(...texts: string[]) { texts.forEach((t, i) => this.write(i, t)); return this; }
  card(text: string) { return this.cards.find((c) => c.text === text)!; }
  /** Accuses these answers and lets everybody vote; `votes` has one list per answer. */
  accuse(by: number, ...texts: string[]) { this.do('accuse', by); for (const t of texts) this.do('pick', by, { card: this.card(t).id }); return this.do('charge', by); }
  vote(...votes: (boolean | null)[]) { votes.forEach((guilty, i) => { if (guilty !== null) this.do('vote', i, { guilty }); }); return this; }
  without(...gone: number[]) { this.s = game.setActivePlayers!(this.s, this.ids.filter((_, i) => !gone.includes(i))); return this; }
  next() { assert.ok(game.isPhaseOver(this.s)); this.s = game.nextPhase(this.s); return this.wait(SPIN_MS); }
}

// ─── Same or different ───────────────────────────────────────────────────────

const none: ReadonlySet<string> = new Set();

test('the same: accents, capitals, sounds, plurals, articles and slips of the finger', () => {
  const pairs: [StopThemeId, string][] = [
    ['names', 'José/joze Jozé/jose Luís/Luiz Wilian/William Thiago/Tiago Felippe/Felipe Raphael/Rafael Hélio/Elio Yasmin/Iasmim Fernanda/Fernadna Mateus/Matheus Kátia/Cátia Kleber/Cléber Igor/Ygor Wagner/Vagner Tomás/Tomaz Vítor/Victor Heloísa/Eloiza Isabela/Izabella'],
    ['foods', 'Xuxu/chuchu limão/limões abacte/abacate jiló/giló Queijo/keijo Alface/auface açaí/assai Pastéis/pastel melancia/melansia O_abacate/abacate cenoura/senoura maçã/massã abacaxi/abacachi pão_de_queijo/pao_queijo'],
    ['animals', 'girafa/jirafa cachorro/cachorra gato/gata pato/patas leão/leões jacaré/jacares zebra/zébra bem-te-vi/bemtevi'],
    ['objects', 'guarda-chuva/guardachuva Guarda-sol/guardassol Taça/tassa Cachecol/caxecol flor/Flores Vassoura/vasoura papel/papéis Xícara/chícara armário/armario caneta/canetas'],
    ['places', 'Brasil/brazil São_Paulo/sao_paulo Suíça/suissa Goiás/goias Paraguai/paraguay'],
    ['jobs', 'médico/médica professor/Professora Engenheiro/engenhero cozinheiro/cozinheiras dentista/dentistas'],
    ['colors', 'Vermelho/vermelha amarelo/amarela rosa/roza roxo/rocho'],
    ['transport', 'ônibus/onibus Caminhão/caminhões Bicicleta/bicicreta táxi/taxi'],
    ['sports', 'Corinthians/Corintians vôlei/volei judô/judo'],
    ['screen', 'O_Rei_Leão/rei_leao Homem-Aranha/homem_aranha Guerra_nas_Estrelas/guerra_das_estrelas Shrek/shrek'],
    ['music', 'The_Beatles/beatles AC/DC|acdc Legião_Urbana/legiao_urbna Os_Mutantes/mutantes Racionais_MC\'s/racionais_mcs'],
    ['cars', 'Volkswagen/volksvagem Chevrolet/chevrole Hyundai/hiundai Fusca/fuska'],
  ];
  for (const [theme, list] of pairs) for (const pair of list.split(' ')) {
    const [a, b] = pair.split(pair.includes('|') ? '|' : '/').map((t) => t.replace(/_/g, ' ')) as [string, string];
    assert.ok(sameAnswer(a, b, theme, none), `${a} = ${b}`); assert.ok(sameAnswer(b, a, theme, none), `${b} = ${a}`);
  }
});

test('different: other people, other things, even when they look alike', () => {
  const pairs: [StopThemeId, string][] = [
    ['names', 'Mário/Maria Bruno/Bruna Daniel/Daniela Rafael/Rafaela Paulo/Paula Marcelo/Marcela Ana/Ane Carla/Carlos Júlio/Júlia Julio/Juliano Marcos/Márcia Fernando/Fernanda Leonardo/Leandro Leandro/Leandra Luan/Luana Renato/Renata José/João Eva/Ivo'],
    ['animals', 'Pato/Peru Gato/Galo Foca/Formiga Mosca/Mosquito Galo/Galinha Pombo/Porco'], ['places', 'Cuba/Cubatão Paris/Peru Paraná/Pará Chile/China Recife/Roma'],
    ['objects', 'Bola/Bolo Copo/Copa Mala/Mola Faca/Foice Vaso/Vassoura Porta/Prato'], ['foods', 'Laranja/Lima Pera/Peixe Milho/Melão Tomate/Tamarindo Uva/Umbu Abacate/Abacaxi'], ['colors', 'Rosa/Roxo Verde/Vermelho Prata/Preto'],
    ['sports', 'Palmeiras/Paraná Santos/Santa_Cruz Vasco/Vitória'], ['cars', 'Gol/Golf Fiat/Fit Civic/City Uno/Onix Polo/Palio'], ['transport', 'Moto/Metrô Barco/Balsa'],
  ];
  for (const [theme, list] of pairs) for (const pair of list.split(' ')) { const [a, b] = pair.replace(/_/g, ' ').split('/') as [string, string]; assert.ok(!sameAnswer(a, b, theme, none) && !sameAnswer(b, a, theme, none), `${a} ≠ ${b}`); }
  // Close, but both are words the game knows
  const known = new Set(['Marina', 'Mariana', 'Elaine', 'Eliane', 'França', 'Franca'].map(plainKey));
  for (const [a, b] of [['Marina', 'Mariana'], ['Elaine', 'eliane']] as const) { assert.ok(!sameAnswer(a, b, 'names', known)); assert.ok(sameAnswer(a, b, 'names', none)); }
});

test('slips: missing, extra, changed and swapped letters', () => {
  assert.deepEqual([slips('', ''), slips('abc', ''), slips('abc', 'abc'), slips('abc', 'acb'), slips('abc', 'abcd'), slips('abc', 'ac'), slips('abc', 'xbc'), slips('kitten', 'sitting')], [0, 3, 0, 1, 1, 1, 1, 3]);
});

test('the first letter: accents and articles, and titles that begin with one', () => {
  const yes = (text: string, letter: string, theme: StopThemeId = 'foods') => startsWithLetter(text, letter, theme);
  assert.ok(yes('abacate', 'A') && yes('  Óleo', 'O') && yes('o abacate', 'A') && yes('Ícaro', 'I', 'names') && yes('“Uva”', 'U') && yes('A', 'A'));
  assert.ok(!yes('a banana', 'A') && !yes('banana', 'A') && !yes('', 'A') && !yes('🍌', 'B') && !yes('ovo', 'A'));
  assert.ok(yes('O Rei Leão', 'O', 'screen') && yes('O Rei Leão', 'R', 'screen') && !yes('O Rei Leão', 'L', 'screen') && yes('The Beatles', 'B', 'music') && yes('Os Mutantes', 'O', 'music'));
});

// ─── Content ─────────────────────────────────────────────────────────────────

test('cards: every theme, fair letters, words that fit and are not each other', () => {
  assert.ok(CARDS.length >= 200, String(CARDS.length));
  for (const { id } of STOP_THEMES) assert.ok(CARDS.filter((c) => c.theme === id).length >= 12, id);
  for (const c of CARDS) {
    const name = cardsDeck.key(c), known = new Set(c.words.map(plainKey)); assert.ok(cardsDeck.read(c), name); assert.equal(known.size, c.words.length, name);
    c.words.forEach((a, i) => { for (const b of c.words.slice(i + 1)) assert.ok(!sameAnswer(a, b, c.theme, known), `${name}: ${a} = ${b}`); });
  }
  const good = CARDS[0]!; for (const bad of [{ ...good, theme: 'body' }, { ...good, letter: 'a' }, { ...good, letter: 'AB' }, { ...good, words: ['Ana', 'Alex'] }, { ...good, words: ['Ana', 'Alex', 'Bia'] }, { ...good, words: ['Ana', 'Alex', 'A'.repeat(41)] }, { ...good, words: 'Ana' }, { ...good, theme: '__proto__' }]) assert.equal(cardsDeck.read(bad), null, JSON.stringify(bad).slice(0, 80));
});

test('rounds: themes take turns, letters vary, and what is new comes first', () => {
  for (let n = 1; n <= 60; n++) {
    seed(n); const rounds = chooseRounds(deal(cardsDeck), 24), key = rounds.map(cardsDeck.key);
    assert.equal(rounds.length, 24); assert.equal(new Set(key).size, 24);
    for (const half of [rounds.slice(0, 12), rounds.slice(12)]) assert.equal(new Set(half.map((c) => c.theme)).size, 12, 'every theme once');
    rounds.forEach((c, i) => { if (i) { assert.notEqual(c.letter, rounds[i - 1]!.letter); assert.notEqual(c.theme, rounds[i - 1]!.theme); } });
    assert.ok(new Set(rounds.slice(0, 12).map((c) => c.letter)).size >= 10, 'hardly any letter twice');
  }
  // A thin deck still makes a match, and a tiny one a shorter match
  assert.equal(chooseRounds(CARDS.filter((c) => c.theme === 'cars').slice(0, 7), 6).length, 6); assert.equal(chooseRounds(CARDS.slice(0, 3), 6).length, 3);
});

// ─── A round ─────────────────────────────────────────────────────────────────

test('the draw: nobody gets the letter before it stops', () => {
  const pass = clock(), at = (s: ReturnType<typeof game.initialize>) => game.getPublicState(s);
  let s = game.initialize(players(3), 6, {}); assert.deepEqual([at(s).subPhase, at(s).letter, at(s).round, at(s).totalRounds], ['spin', null, 1, 6]);
  assert.ok(!JSON.stringify([at(s), game.getPrivateState(s, 'p0')]).includes(`"${s.rounds[0]!.letter}"`));
  s = game.handleAction(s, 'p0', { type: 'answer', data: { text: 'abacate', done: true } }); assert.equal(s.answers.size, 0, 'too early');
  pass(SPIN_MS); s = game.tick!(s); assert.deepEqual([at(s).subPhase, at(s).letter, at(s).timeLeftMs], ['writing', s.rounds[0]!.letter, DEFAULT_ANSWER_MS]);
});

test('writing: the answers stay on the phones until everybody has finished', () => {
  const t = new Table(3).write(0, 'Abacate').write(1, 'Amor', false);
  assert.deepEqual([t.p.subPhase, t.p.doneIds, t.p.cards], ['writing', ['p0'], null]); assert.ok(!/abacate|amor/i.test(JSON.stringify([t.p, t.mine(2)])));
  assert.deepEqual([t.mine(0), t.mine(1).answer, t.mine(1).done], [{ answer: 'Abacate', done: true, canAccuse: false, vote: null }, 'Amor', false]);
  t.write(0, 'Alface', false); assert.deepEqual(t.p.doneIds, [], 'changed their mind'); t.write(0, 'Alface').write(1, 'amora').write(2, 'banana'); assert.equal(t.p.subPhase, 'writing', 'wrong letter: not accepted');
  t.write(2, 'Açaí'); assert.equal(t.p.subPhase, 'review'); assert.deepEqual(t.cards.map((c) => c.text), ['Açaí', 'Alface', 'Amora']);
});

test('time is over: what was typed counts, if it fits, and the rest is blank', () => {
  const t = new Table(4).write(0, 'Abacate').write(1, 'abacax', false).write(2, 'ban', false); t.wait(DEFAULT_ANSWER_MS); assert.equal(t.p.subPhase, 'writing', 'the last ones are on their way');
  t.write(1, 'abacaxi', false).wait(GRACE_MS); assert.deepEqual([t.p.subPhase, t.cards.map((c) => c.text), t.p.blankIds], ['review', ['Abacate', 'Abacaxi'], ['p2', 'p3']]);
  assert.equal(t.p.ideas.length, 3); assert.ok(t.p.ideas.every((w) => FRUIT.words.includes(w) && !['Abacate', 'Abacaxi'].includes(w)), String(t.p.ideas));
  assert.deepEqual(new Table(2).all('Amora', 'Acerola').p.ideas, [], 'nobody needs them');
});

test('points: 10 alone, 5 repeated, nothing for a blank', () => {
  const t = new Table(6).all('abacate', 'Abacte', 'O Abacate', 'Alface', 'Ameixas'); t.write(5, '');
  assert.deepEqual(t.cards.map((c) => [c.text, c.ids, c.points, c.guilty]), [['Abacate', ['p0', 'p1', 'p2'], 5, null], ['Alface', ['p3'], 10, null], ['Ameixas', ['p4'], 10, null]]);
  assert.deepEqual(t.card('Abacate').also, ['Abacte'], 'an article is not another spelling'); for (let i = 0; i < 6; i++) t.do('next', i);
  assert.ok(game.isPhaseOver(t.s)); assert.deepEqual(t.points, [5, 5, 5, 10, 10, 0]);
});

test('one card can bring two groups together, and most people decide how it is written', () => {
  const group = (...texts: string[]) => groupAnswers(texts.map((text, i) => ({ id: `p${i}`, text })), { theme: 'foods', letter: 'A', words: ['Abacate'] });
  const chain = group('abacatr', 'abacste', 'abacate'); assert.equal(chain.length, 1); assert.deepEqual([chain[0]!.text, chain[0]!.ids.length], ['Abacate', 3]);
  assert.equal(group('abacte', 'abacte', 'abacate')[0]!.text, 'Abacte'); assert.deepEqual(group(), []);
});

test('answers are tidied up: one line, short, nothing invisible', () => {
  assert.deepEqual(['  a\n\n b\t c ', 'x\u200Bx', '', null, 7, {}, ['a'], 'á'.repeat(99), `${'a'.repeat(39)} bc`, 'A'.repeat(1e6)].map(readAnswer), ['a b c', 'x x', '', '', '', '', '', 'á'.repeat(40), 'a'.repeat(39), 'A'.repeat(40)]);
});

test('going on: when everybody is ready, or when the minute is over', () => {
  const t = new Table(3).all('Abacate', 'Alface', 'Amora').do('next', 0).do('next', 0).do('next', 1); assert.deepEqual([t.p.subPhase, t.p.doneIds, t.p.timeLeftMs], ['review', ['p0', 'p1'], REVIEW_MS]);
  t.wait(REVIEW_MS - 1); assert.equal(t.p.subPhase, 'review'); t.wait(1); assert.equal(t.p.subPhase, 'over'); assert.deepEqual(t.points, [10, 10, 10]);
  t.next(); assert.deepEqual([t.p.round, t.p.subPhase, t.p.cards, t.p.doneIds, t.mine(0).answer], [2, 'writing', null, [], '']);
});

test('nobody wrote anything: a short look at what it could have been', () => {
  const t = new Table(2).write(0, '').write(1, ''); assert.deepEqual([t.p.subPhase, t.cards, t.p.blankIds, t.p.ideas.length, t.p.timeLeftMs], ['review', [], ['p0', 'p1'], 3, VERDICT_MS]);
  t.do('accuse', 0).do('next', 0).do('next', 1); assert.equal(t.p.subPhase, 'review'); t.wait(VERDICT_MS); assert.ok(game.isPhaseOver(t.s)); assert.deepEqual(t.points, [0, 0]);
});

// ─── TROLLOU ─────────────────────────────────────────────────────────────────

test('majority is half plus one, from 2 to 20 people', () => {
  assert.deepEqual([2, 3, 4, 5, 6, 7, 10, 19, 20].map(majority), [2, 2, 3, 3, 4, 4, 6, 10, 11]);
  for (let n = 2; n <= 20; n++) for (const yes of [majority(n) - 1, majority(n)]) {
    const t = new Table(n); for (let i = 0; i < n; i++) t.write(i, `a${'bcdfghjklmnpqrstvwxz'[i]!.repeat(6)}`);
    t.do('accuse', 0).do('pick', 0, { card: 0 }).do('charge', 0); assert.equal(t.p.trial!.need, majority(n)); for (let i = 0; i < n; i++) t.do('vote', i, { guilty: i < yes });
    assert.deepEqual([t.p.subPhase, t.cards[0]!.guilty, t.p.trial!.result], ['verdict', yes === majority(n), { yes, no: n - yes }], `${yes} of ${n}`);
  }
});

test('two people at the table: only an honest troll loses the points', () => {
  const t = new Table(2).all('Abacate', 'Azarado').accuse(0, 'Azarado').vote(true, false); assert.deepEqual([t.p.trial!.need, t.card('Azarado').guilty], [2, false]); t.wait(VERDICT_MS); assert.deepEqual(t.points, [10, 10]);
  t.next().all('Abacate', 'Azarado').accuse(0, 'Azarado').vote(true, true).wait(VERDICT_MS); assert.deepEqual(t.points, [10, 0]);
});

test('an accusation: everybody sees it at once, only who pressed chooses, and the table decides', () => {
  const t = new Table(4).all('Abacate', 'Azarado', 'Arroz doido', 'Alface').do('next', 2); assert.ok(t.mine(1).canAccuse); t.do('accuse', 1);
  assert.deepEqual([t.p.subPhase, t.p.trial!.byId, t.p.trial!.picked, t.p.timeLeftMs, t.mine(1).canAccuse], ['accusing', 'p1', [], ACCUSE_MS, false]);
  const doido = t.card('Arroz doido').id, azar = t.card('Azarado').id;
  t.do('accuse', 0).do('next', 0).do('pick', 0, { card: doido }).do('charge', 1); assert.deepEqual([t.p.trial!.byId, t.p.trial!.picked, t.p.subPhase], ['p1', [], 'accusing']);
  t.do('pick', 1, { card: doido }).do('pick', 1, { card: 0 }).do('pick', 1, { card: 0 }).do('pick', 1, { card: azar }).do('pick', 1, { card: 99 }).do('pick', 1, { card: '1' }).do('pick', 1); assert.deepEqual(t.p.trial!.picked, [doido, azar]);
  t.do('charge', 1); assert.deepEqual([t.p.subPhase, t.p.trial!.at, t.p.timeLeftMs], ['voting', 0, VOTE_MS]);
  t.vote(true, true, false).do('vote', 3, { guilty: 'yes' }); assert.deepEqual([t.p.trial!.votedIds, t.p.trial!.result, t.mine(0).vote, t.mine(3).vote, t.cards[doido]!.guilty], [['p0', 'p1', 'p2'], null, true, null, null], 'who voted, not what');
  assert.deepEqual(Object.keys(t.p.trial!).sort(), ['at', 'byId', 'need', 'picked', 'result', 'votedIds'], 'and nobody is told what the others voted');
  t.do('vote', 3, { guilty: true }); assert.deepEqual([t.p.subPhase, t.p.trial!.result, t.cards[doido]!.guilty, t.cards[doido]!.points], ['verdict', { yes: 3, no: 1 }, true, 0]);
  t.wait(VERDICT_MS); assert.deepEqual([t.p.subPhase, t.p.trial!.at, t.p.trial!.votedIds, t.p.trial!.result, t.mine(0).vote], ['voting', 1, [], null, null]);
  t.vote(false, true, true, false); assert.deepEqual([t.cards[azar]!.guilty, t.cards[azar]!.points], [false, 10]); t.wait(VERDICT_MS); assert.equal(t.p.subPhase, 'over', 'one accusation per round'); assert.deepEqual(t.points, [10, 10, 0, 10]);
});

test('a condemned answer costs everybody who wrote it, and nobody else', () => {
  const t = new Table(4).all('Abcde', 'abcde', 'Alface', 'alface').accuse(3, 'Abcde').vote(true, false, true, true).wait(VERDICT_MS); assert.deepEqual(t.points, [0, 0, 5, 5]);
});

test('changing a vote is fine while others think, and silence is not a yes', () => {
  const t = new Table(4).all('Abacate', 'Alface', 'Amora', 'Azul').accuse(0, 'Azul').vote(false, true, true); t.do('vote', 0, { guilty: true }).do('vote', 1, { guilty: false }); t.wait(VOTE_MS);
  assert.deepEqual([t.p.trial!.result, t.card('Azul').guilty], [{ yes: 2, no: 2 }, false]);
});

test('giving up: the clock goes on where it was, and that person had their chance', () => {
  const t = new Table(3).all('Abacate', 'Alface', 'Amora'); t.wait(20_000).do('next', 0).do('accuse', 0).wait(30_000).do('withdraw', 0);
  assert.deepEqual([t.p.subPhase, t.p.trial, t.p.timeLeftMs, t.p.doneIds, t.mine(0).canAccuse, t.mine(1).canAccuse], ['review', null, REVIEW_MS - 20_000, [], false, true]);
  t.do('accuse', 0); assert.equal(t.p.subPhase, 'review'); t.wait(REVIEW_MS - 21_000).do('accuse', 1).do('withdraw', 2); assert.equal(t.p.subPhase, 'accusing'); t.do('withdraw', 1); assert.equal(t.p.timeLeftMs, REVIEW_LEAST_MS);
  t.do('next', 0).do('next', 1).do('next', 2).next().all('Abacate', 'Alface', 'Amora'); assert.ok(t.mine(0).canAccuse, 'a new round, a new chance');
});

test('time to accuse is over: what is marked goes to the vote, nothing marked is nothing', () => {
  const t = new Table(3).all('Abacate', 'Alface', 'Amora').do('accuse', 0).do('pick', 0, { card: 1 }).wait(ACCUSE_MS); assert.equal(t.p.subPhase, 'voting');
  const u = new Table(3).all('Abacate', 'Alface', 'Amora').do('accuse', 0).wait(ACCUSE_MS); assert.deepEqual([u.p.subPhase, u.mine(0).canAccuse], ['review', false]);
});

test(`at most ${STOP_MAX_ACCUSED} answers in one accusation`, () => {
  const t = new Table(8); 'bdfgjmpr'.split('').forEach((l, i) => t.write(i, `a${l.repeat(6)}`)); t.do('accuse', 0); for (let i = 0; i < 8; i++) t.do('pick', 0, { card: i }); assert.equal(t.p.trial!.picked.length, STOP_MAX_ACCUSED);
  t.do('pick', 0, { card: 0 }).do('pick', 0, { card: 7 }); assert.deepEqual(t.p.trial!.picked, [1, 2, 3, 4, 5, 7]);
});

// ─── People who disappear ────────────────────────────────────────────────────

test('nobody waits for a phone without signal', () => {
  const t = new Table(4).write(0, 'Abacate').write(1, 'Alface').write(2, 'Amo', false).without(2, 3); assert.deepEqual([t.p.subPhase, t.p.blankIds, t.cards.map((c) => c.text), t.p.present], ['review', ['p3'], ['Abacate', 'Alface', 'Amo'], 2], 'what was typed counts');
  t.do('next', 0); assert.equal(t.p.subPhase, 'review'); t.without(1, 2, 3); assert.equal(t.p.subPhase, 'over');
  const v = new Table(5).all('Abacate', 'Alface', 'Amora', 'Azul', 'Acerola').accuse(0, 'Azul').vote(true, true, null, null, false); assert.equal(v.p.trial!.need, 3); v.without(2, 3);
  assert.deepEqual([v.p.subPhase, v.p.trial!.need, v.p.trial!.result, v.card('Azul').guilty], ['verdict', 2, { yes: 2, no: 1 }, true]);
  const w = new Table(4).all('Abacate', 'Alface', 'Amora', 'Azul').accuse(0, 'Azul').vote(null, true, true).without(1, 2); assert.equal(w.p.subPhase, 'voting'); w.do('vote', 0, { guilty: true }).do('vote', 3, { guilty: false });
  assert.deepEqual(w.p.trial!.result, { yes: 1, no: 1 }, 'a vote leaves with its phone');
});

test('everybody disappears: the game waits for the clock, and somebody can come back', () => {
  const t = new Table(2).write(0, 'Abacate').without(0, 1); assert.equal(t.p.subPhase, 'writing'); t.without(1); assert.equal(t.p.subPhase, 'review'); t.without(0, 1); assert.equal(t.p.subPhase, 'review'); t.wait(REVIEW_MS); assert.equal(t.p.subPhase, 'over');
});

test('whoever accused is gone: the table goes back to the answers', () => {
  const t = new Table(3).all('Abacate', 'Alface', 'Amora').do('accuse', 0).do('pick', 0, { card: 1 }).without(0).wait(AWAY_MS - 1); assert.equal(t.p.subPhase, 'accusing');
  t.wait(1); assert.deepEqual([t.p.subPhase, t.mine(1).canAccuse], ['review', true]);
  const u = new Table(3).all('Abacate', 'Alface', 'Amora').do('next', 1).do('next', 2).do('accuse', 0).without(0).wait(AWAY_MS); assert.equal(u.p.subPhase, 'over', 'the others were ready');
  const b = new Table(3).all('Abacate', 'Alface', 'Amora').do('accuse', 0).without(0).wait(AWAY_MS - 1).without().wait(AWAY_MS); assert.equal(b.p.subPhase, 'accusing', 'back in time');
});

// ─── The whole match ─────────────────────────────────────────────────────────

test('options: only the ones on the TV', () => {
  for (const ms of ANSWER_OPTIONS_MS) assert.equal(new Table(2, 6, { stopAnswerMs: ms }).p.timeLeftMs, ms);
  for (const ms of [0, 1, 1e9, -20_000, '20000', null, NaN, [20_000]]) assert.equal(new Table(2, 6, { stopAnswerMs: ms }).p.timeLeftMs, DEFAULT_ANSWER_MS);
  for (const n of game.info.roundOptions!) assert.equal(game.getPublicState(game.initialize(players(2), n)).totalRounds, n);
});

test('awards: who thought of something else, who trolled, who saw it', () => {
  const t = new Table(4, 6); const round = (guilty: boolean, ...texts: string[]) => { t.all(...texts); t.accuse(1, texts[2]!).vote(guilty, guilty, false, guilty).wait(VERDICT_MS); };
  round(true, 'Abacate', 'Alface', 'Azul', 'alface'); t.next(); round(true, 'Amora', 'Alface', 'Abobado', 'alface'); t.next(); round(false, 'Acerola', 'Agrião', 'Alho', 'agriao');
  assert.deepEqual(game.getAwards!(t.s), [{ title: 'Fora da Caixa', detail: '3 respostas que ninguém repetiu', ids: ['p0'] }, { title: 'Troll da Noite', detail: 'Condenação em 2 respostas', ids: ['p2'] }, { title: 'Dedo-Duro', detail: '2 denúncias certeiras', ids: ['p1'] }]);
  const quiet = new Table(3); quiet.all('Abacate', 'Abacate', 'Alface'); for (let i = 0; i < 3; i++) quiet.do('next', i); assert.deepEqual(game.getAwards!(quiet.s), []);
  const lazy = new Table(3); for (let n = 0; n < 2; n++) { lazy.all('Abacate', 'Abacate', ''); lazy.write(2, ''); for (let i = 0; i < 3; i++) lazy.do('next', i); if (!n) lazy.next(); }
  assert.deepEqual(game.getAwards!(lazy.s).map((a) => [a.title, a.ids]), [['Vai com as Outras', ['p0', 'p1']], ['Deu Branco', ['p2']]]);
});

test('what was played: the card, and how many had something to say', () => {
  const t = new Table(4); assert.deepEqual(game.getPlayed!(t.s), [{ key: 'foods:A', answers: 0, hits: 0 }]); t.all('Abacate', 'Azul', 'Alface', ''); t.write(3, ''); assert.deepEqual(game.getPlayed!(t.s), [{ key: 'foods:A', answers: 4, hits: 3 }]);
  t.accuse(0, 'Azul').vote(true, true, true, true); assert.deepEqual(game.getPlayed!(t.s), [{ key: 'foods:A', answers: 4, hits: 2 }]);
});

test('300 random matches: always end, points always add up, and nothing leaks', () => {
  for (let n = 0; n < 300; n++) {
    const rnd = seed(n), count = 2 + Math.floor(rnd() * 19), rounds = one([6, 12], rnd), t = new Table(count, rounds), junk = [undefined, null, 7, 'x', {}, [], { card: -1 }, { text: {} }, { guilty: 1 }, { card: 1e9 }];
    t.s = game.initialize(players(count), rounds, {}); const total = new Map<string, number>(); let turns = 0, played = 0;
    for (;;) {
      assert.ok(turns++ < 20_000, `match ${n} never ends`);
      const { p } = t, i = Math.floor(rnd() * count), { letter, words } = t.s.rounds[t.s.round]!;
      if (p.subPhase === 'spin') assert.equal(p.letter, null); if (p.subPhase === 'spin' || p.subPhase === 'writing') assert.equal(p.cards, null);
      if (p.cards) { const who = [...p.cards.flatMap((c) => c.ids), ...p.blankIds]; assert.equal(who.length, count); assert.equal(new Set(who).size, count); for (const c of p.cards) assert.equal(c.points, c.guilty ? 0 : c.ids.length > 1 ? 5 : 10); }
      if (p.trial) assert.ok(p.trial.picked.length <= STOP_MAX_ACCUSED && new Set(p.trial.picked).size === p.trial.picked.length);
      if (game.isPhaseOver(t.s)) {
        played++; for (const [id, x] of Object.entries(game.getPhaseScores(t.s))) { assert.ok([0, 5, 10].includes(x)); total.set(id, (total.get(id) ?? 0) + x); }
        if (game.isGameOver(t.s)) break; t.s = game.nextPhase(t.s); continue;
      }
      const dice = rnd();
      if (dice < 0.05) t.without(...t.ids.map((_, k) => k).filter(() => rnd() < 0.3));
      else if (dice < 0.12) t.do(one(['answer', 'next', 'accuse', 'pick', 'charge', 'withdraw', 'vote', '__proto__', ''], rnd), rnd() < 0.1 ? 99 : i, one(junk, rnd));
      else if (dice < 0.3) t.wait(Math.floor(rnd() * 9000));
      else if (p.subPhase === 'writing') t.write(i, rnd() < 0.7 ? one(words, rnd) : rnd() < 0.5 ? `${letter}${Math.floor(rnd() * 1e6).toString(36)}` : '', rnd() < 0.9);
      else if (p.subPhase === 'review') t.do(rnd() < 0.1 ? 'accuse' : 'next', i);
      else if (p.subPhase === 'accusing') { const by = t.ids.indexOf(p.trial!.byId); t.do(one(['pick', 'pick', 'pick', 'charge', 'withdraw'], rnd), by, { card: Math.floor(rnd() * p.cards!.length) }); }
      else if (p.subPhase === 'voting') t.do('vote', i, { guilty: rnd() < 0.6 });
      else t.wait(1500);
    }
    assert.equal(played, rounds); const list = game.getAwards!(t.s); assert.ok(list.length <= 3); for (const a of list) assert.ok(a.ids.length > 0 && a.detail && a.ids.every((id) => t.ids.includes(id))); assert.ok(Math.max(0, ...total.values()) <= rounds * 10);
  }
});
