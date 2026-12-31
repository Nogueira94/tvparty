import test from 'node:test';
import assert from 'node:assert/strict';
import type { GameDefinition } from '@tv-party-games/shared';
import { codeBreakerDefinition as code } from '../src/games/code-breaker/definition.js';
import type { PegCode } from '../src/games/code-breaker/definition.js';
import { detectiveDefinition as detective } from '../src/games/detective/definition.js';
import { profileDefinition as profile } from '../src/games/profile/definition.js';
import { quizBattleDefinition as quiz } from '../src/games/quiz-battle/definition.js';
import { clock, one, players, seed } from './helpers.js';

type Any = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const ids = (n: number) => players(n).map((p) => p.id);

/** Does what the server does with a game, with its state at hand. */
class Match {
  s: any; pass = clock(); scores: Record<string, number>[] = []; over = false; // eslint-disable-line @typescript-eslint/no-explicit-any
  constructor(readonly game: GameDefinition<any, any, any, any>, n: number, rounds = game.info.totalRounds, settings: Any = {}) { this.s = game.initialize(players(n), rounds, settings); } // eslint-disable-line @typescript-eslint/no-explicit-any
  get p(): Any { return this.game.getPublicState(this.s) as Any; }
  own(id: string): Any { return this.game.getPrivateState(this.s, id) as Any; }
  do(id: string, type: string, data: unknown = {}) { this.s = this.game.handleAction(this.s, id, { type, data }); return this; }
  wait(ms: number) { this.pass(ms); if (this.game.tick) this.s = this.game.tick(this.s); return this; }
  /** Closes the phase, if it is over, and opens the next. */
  next() {
    if (this.over || !this.game.isPhaseOver(this.s)) return false;
    this.scores.push(this.game.getPhaseScores(this.s)); if (this.game.isGameOver(this.s)) this.over = true; else this.s = this.game.nextPhase(this.s); return true;
  }
}

// ─── Quiz Battle ─────────────────────────────────────────────────────────────

test('quiz: faster is worth more, wrong and late are worth nothing, and an answer is final', () => {
  const m = new Match(quiz, 4, 5, { quizTimeLimitMs: 20_000 }), right = m.s.questions[0].correctIndex as number, wrong = (right + 1) % 4;
  m.do('p0', 'answer', { optionIndex: right }); m.wait(5_000).do('p1', 'answer', { optionIndex: right }); m.do('p2', 'answer', { optionIndex: wrong }); m.do('p2', 'answer', { optionIndex: right }); assert.equal(m.own('p2')['myAnswer'], wrong);
  for (const optionIndex of [-1, 4, 1.5, '1', null, undefined, NaN, {}]) m.do('p3', 'answer', { optionIndex }); assert.equal(m.own('p3')['answered'], false); assert.equal(m.p['phase'], 'answering'); assert.equal(m.next(), false);
  m.wait(15_000); assert.equal(m.p['phase'], 'revealing'); assert.ok(m.next()); assert.deepEqual(m.scores[0], { p0: 1000, p1: 750, p2: 0, p3: 0 }); assert.equal(m.p['questionIndex'], 1); assert.equal(m.own('p0')['answered'], false);
});

test('quiz: the answer stays secret until everybody who is here has answered', () => {
  const m = new Match(quiz, 3, 5), right = m.s.questions[0].correctIndex as number; m.do('p0', 'answer', { optionIndex: right });
  assert.equal(m.p['revealData'], undefined); assert.deepEqual(m.p['answeredIds'], ['p0']); assert.ok(!JSON.stringify([m.p, m.own('p1')]).includes('correctIndex')); m.do('p1', 'answer', { optionIndex: 0 }); assert.equal(m.p['phase'], 'answering');
  m.s = quiz.setActivePlayers!(m.s, []); assert.equal(m.p['phase'], 'answering', 'nobody here is not everybody'); m.s = quiz.setActivePlayers!(m.s, ['p0', 'p1']); const end = m.p; assert.equal(end['revealData']['correctIndex'], right);
});

test('quiz: as many questions as asked for, all different, and the time asked for within reason', () => {
  for (const n of [5, 10, 15]) { const m = new Match(quiz, 2, n); assert.equal(m.p['totalQuestions'], n); assert.equal(new Set((m.s.questions as Any[]).map((q) => q['id'])).size, n); }
  for (const [asked, got] of [[10_000, 10_000], [1, 5_000], [1e9, 60_000], ['x', 20_000]]) assert.equal(new Match(quiz, 2, 5, { quizTimeLimitMs: asked }).p['totalTimeMs'], got);
});

// ─── Mega Senha ──────────────────────────────────────────────────────────────

test('mega senha: the pegs of each guess', () => {
  for (const [secret, guess, exact, partial] of [
    [[0, 1, 2, 3], [0, 1, 2, 3], 4, 0], [[0, 1, 2, 3], [3, 2, 1, 0], 0, 4], [[0, 1, 2, 3], [4, 5, 4, 5], 0, 0], [[0, 0, 1, 1], [0, 1, 0, 1], 2, 2],
    [[0, 0, 0, 1], [1, 1, 1, 0], 0, 2], [[5, 5, 5, 5], [5, 0, 0, 0], 1, 0], [[0, 1, 2, 3], [0, 0, 0, 0], 1, 0], [[1, 2, 2, 3], [2, 2, 1, 1], 1, 2],
  ] as [PegCode, PegCode, number, number][]) {
    const m = new Match(code, 2); m.s = { ...m.s, secretCode: secret }; m.do('p0', 'submit_guess', { guess }); const g = m.p['guesses'][0]; assert.deepEqual([g.exact, g.partial, g.submittedBy], [exact, partial, 'p0'], `${secret} ${guess}`);
  }
});

test('mega senha: together to win, sooner is worth more, and the code shows only at the end', () => {
  const m = new Match(code, 3), secret: PegCode = [0, 1, 2, 3], wrong = [5, 5, 5, 5]; m.s = { ...m.s, secretCode: secret };
  for (const guess of [null, 'x', [0, 1, 2], [0, 1, 2, 3, 4], [0, 1, 2, 6], [0, 1, 2, -1], [0, 1, 2, '3'], [0.5, 1, 2, 3]]) m.do('p0', 'submit_guess', { guess }); assert.equal(m.p['guesses'].length, 0);
  m.do('p0', 'submit_guess', { guess: wrong }).do('p1', 'submit_guess', { guess: secret }); assert.equal(m.p['guesses'].length, 1, 'one guess per row'); assert.equal(m.p['won'], false); m.next();
  m.wait(59_999); assert.equal(m.next(), false); m.wait(1); assert.equal(m.p['guesses'][1].guess, null, 'nobody tried: the row is gone'); m.next(); assert.equal(m.p['currentAttempt'], 3); assert.ok([m.p, m.own('p0')].every((x) => !JSON.stringify(x).includes('[0,1,2,3]')));
  m.do('p2', 'submit_guess', { guess: secret }); assert.deepEqual(m.p['secretCode'], secret); m.next(); assert.ok(m.over); assert.deepEqual(m.scores.at(-1), { p0: 800, p1: 800, p2: 800 });
  const lost = new Match(code, 1); lost.s = { ...lost.s, secretCode: secret }; for (let i = 0; i < 10; i++) { assert.equal(lost.p['secretCode'], null); lost.do('p0', 'submit_guess', { guess: wrong }); if (i === 9) assert.deepEqual(lost.p['secretCode'], secret); lost.next(); } assert.ok(lost.over); assert.deepEqual(lost.scores.at(-1), { p0: 0 });
});

// ─── Perfil ──────────────────────────────────────────────────────────────────

const subject = { category: 'person', answer: 'Santos Dumont', aliases: ['Alberto Santos Dumont', 'O Pai da Aviação'], clues: Array.from({ length: 20 }, (_, i) => `Dica ${i + 1}`) };
const about = (n = 3, settings: Any = {}) => { const m = new Match(profile, n, 5, settings); m.s = { ...m.s, subjects: [subject, ...m.s.subjects.slice(1)] }; return m; };

test('perfil: a clue every 30 s, and each one costs 100 points', () => {
  const m = about(); assert.deepEqual(m.p['revealedClues'], ['Dica 1']); m.wait(29_999); assert.equal(m.p['revealedClues'].length, 1); m.wait(1); assert.equal(m.p['revealedClues'].length, 2); m.wait(30_000);
  assert.ok(!JSON.stringify([m.p, m.own('p0')]).includes('Dumont')); m.do('p1', 'submit_guess', { guess: 'santos dumont' }); assert.equal(m.p['roundAnswer'], 'Santos Dumont'); assert.equal(m.p['roundWinnerId'], 'p1'); m.do('p2', 'submit_guess', { guess: 'Santos Dumont' }); assert.equal(m.p['roundWinnerId'], 'p1', 'the first takes it');
  assert.equal(m.next(), false); m.wait(4_000); assert.ok(m.next()); assert.deepEqual(m.scores[0], { p0: 0, p1: 1800, p2: 0 }); assert.equal(m.p['subjectIndex'], 1); assert.equal(m.p['currentClueIndex'], 0); assert.equal(m.p['roundAnswer'], null);
  const none = about(); for (let i = 0; i < 20; i++) none.wait(30_000); assert.equal(none.p['subPhase'], 'round_over'); assert.equal(none.p['roundWinnerId'], null); none.wait(4_000).next(); assert.deepEqual(none.scores[0], { p0: 0, p1: 0, p2: 0 });
});

test('perfil: accents, articles and nicknames are fine; lists, scraps and nothing are not', () => {
  for (const guess of ['SANTOS DUMONT', ' Santos  Dumont ', 'o Santos Dumont', 'Alberto Santos Dumont', 'pai da aviacao', 'O pai da aviação', 'santos dumon']) assert.equal(about().do('p0', 'submit_guess', { guess }).p['roundWinnerId'], 'p0', guess);
  for (const guess of ['', '   ', null, undefined, {}, 'Santos', 'Pelé', 'santos dumont pelé einstein xuxa senna', 'x'.repeat(5000)]) { const m = about().do('p0', 'submit_guess', { guess }); assert.equal(m.p['roundWinnerId'], null, String(guess).slice(0, 40)); assert.ok(String(m.own('p0')['lastWrongGuess'] ?? '').length <= 60); assert.ok(!JSON.stringify(m.own('p1')).includes('Pelé'), 'a wrong guess is nobody else\'s business'); }
});

test('perfil: free, one guess per clue, or a number of them', () => {
  const wrong = (m: Match, times: number) => { for (let i = 0; i < times; i++) m.do('p0', 'submit_guess', { guess: 'Pelé' }); return m.p['attempts']['p0']; };
  assert.equal(wrong(about(), 9), 9); assert.equal(about(3, { profileGuessMode: 'whatever' }).p['guessMode'], 'unlimited');
  const tip = about(3, { profileGuessMode: 'one_per_tip' }); assert.equal(wrong(tip, 5), 1); assert.ok(tip.own('p0')['hasGuessedThisTip']); assert.ok(!tip.own('p1')['hasGuessedThisTip']); tip.wait(30_000); assert.equal(wrong(tip, 5), 2);
  const few = about(3, { profileGuessMode: 'limited', profileGuessLimit: 3 }); assert.equal(few.own('p0')['guessesRemaining'], 3); assert.equal(wrong(few, 9), 3); assert.equal(few.own('p0')['guessesRemaining'], 0); few.do('p0', 'submit_guess', { guess: 'Santos Dumont' }); assert.equal(few.p['roundWinnerId'], null); few.do('p1', 'submit_guess', { guess: 'Santos Dumont' }); assert.equal(few.p['roundWinnerId'], 'p1');
});

// ─── Detetive ────────────────────────────────────────────────────────────────

const cast = (n = 5) => { const m = new Match(detective, n), role = (r: string) => ids(n).filter((id) => m.own(id)['myRole'] === r); return { m, boss: role('detective')[0]!, culprit: role('culprit')[0]!, witnesses: role('witness') }; };

test('detetive: one detective, one culprit, and nobody finds out before the end', () => {
  for (let n = 3; n <= 10; n++) { seed(n); const { m, boss, culprit, witnesses } = cast(n); assert.ok(boss && culprit); assert.equal(witnesses.length, n - 2); assert.equal(m.p['detectiveId'], boss); assert.equal(m.p['culpritId'], null); assert.equal(m.p['revealData'], null); assert.ok(!/culprit"|witness/.test(JSON.stringify(m.p))); assert.equal(m.p['totalRounds'], n - 1); }
  assert.equal(cast().m.own('stranger')['myRole'], null);
});

test('detetive: asks, hears yes or no, and accuses', () => {
  const { m, boss, culprit, witnesses } = cast(3), [other] = witnesses as [string]; m.do(boss, 'pick_suspect', { suspectId: other }); assert.equal(m.p['currentSuspectId'], null, 'first everybody reads the cards'); m.wait(10_000);
  for (const suspectId of [boss, 'nobody', null, {}]) m.do(boss, 'pick_suspect', { suspectId }); m.do(other, 'pick_suspect', { suspectId: culprit }).do(boss, 'ask_question', { question: 'sem suspeito?' }); assert.equal(m.p['subPhase'], 'investigation'); assert.equal(m.p['currentSuspectId'], null);
  m.do(boss, 'pick_suspect', { suspectId: other }).do(boss, 'ask_question', { question: '   ' }); assert.equal(m.p['subPhase'], 'investigation'); m.do(boss, 'ask_question', { question: 'x'.repeat(5000) }); assert.equal(m.p['currentQuestion'].length, 140); assert.ok(m.own(other)['isMyTurnToAnswer']);
  m.do(culprit, 'answer_question', { answer: 'yes' }).do(other, 'answer_question', { answer: 'maybe' }); assert.equal(m.p['qaLog'].length, 0); m.do(other, 'answer_question', { answer: 'no' }); assert.equal(m.p['qaLog'][0].answer, 'no'); m.do(boss, 'accuse', { accusedId: culprit }); assert.equal(m.p['accusedId'], null, 'not yet');
  m.do(boss, 'pick_suspect', { suspectId: culprit }).do(boss, 'ask_question', { question: 'Foi você?' }).do(culprit, 'answer_question', { answer: 'no' }); assert.equal(m.p['subPhase'], 'accusation'); m.do(other, 'accuse', { accusedId: culprit }).do(boss, 'accuse', { accusedId: boss }); assert.equal(m.p['subPhase'], 'accusation');
  m.do(boss, 'accuse', { accusedId: culprit }); assert.equal(m.p['culpritId'], culprit); assert.equal(m.p['detectiveCorrect'], true); assert.equal(m.next(), false); m.wait(8_000).next(); assert.ok(m.over); assert.deepEqual(m.scores[0], { [boss]: 1000, [culprit]: 0, [other]: 100 });
});

test('detetive: whoever falls asleep does not hold the table', () => {
  const { m, boss, culprit, witnesses } = cast(4); m.wait(10_000).do(boss, 'pick_suspect', { suspectId: culprit }).do(boss, 'ask_question', { question: 'Foi você?' }).wait(30_000); assert.equal(m.p['qaLog'][0].answer, null); assert.equal(m.p['roundsLeft'], 2);
  m.wait(45_000).wait(45_000); assert.equal(m.p['subPhase'], 'accusation'); m.do(boss, 'accuse', { accusedId: witnesses[0] }).wait(8_000).next(); assert.deepEqual(m.scores[0], { [boss]: 0, [culprit]: 300, [witnesses[0]!]: 100, [witnesses[1]!]: 100 });
  const asleep = cast(6).m; for (let i = 0; i < 40 && !asleep.over; i++) asleep.wait(45_000).next(); assert.ok(asleep.over); assert.ok(asleep.p['accusedId'] && asleep.p['accusedId'] !== asleep.p['detectiveId']);
});

// ─── All four ────────────────────────────────────────────────────────────────

const JUNK: unknown[] = [undefined, null, 0, -1, 1e9, NaN, '', 'x', '__proto__', [], {}, [null], { toString: 1 }, true];
const MOVES: Record<string, (m: Match, rnd: () => number) => [string, Any]> = {
  'quiz-battle': (_m, rnd) => ['answer', { optionIndex: Math.floor(rnd() * 4) }],
  'code-breaker': (_m, rnd) => ['submit_guess', { guess: Array.from({ length: 4 }, () => Math.floor(rnd() * 6)) }],
  profile: (m, rnd) => ['submit_guess', { guess: rnd() < 0.1 ? m.s.subjects[m.p['subjectIndex']].answer : 'Pelé' }],
  detective: (m, rnd) => one([['pick_suspect', { suspectId: one(m.s.playerIds, rnd) }], ['ask_question', { question: 'Foi você?' }], ['answer_question', { answer: one(['yes', 'no'], rnd) }], ['accuse', { accusedId: one(m.s.playerIds, rnd) }]] as [string, Any][], rnd),
};

test('300 random matches of each: they always end, with scores that add up, and nothing sent by a phone breaks them', () => {
  for (const game of [quiz, code, profile, detective] as GameDefinition<any, any, any, any>[]) for (let k = 1; k <= 300; k++) { // eslint-disable-line @typescript-eslint/no-explicit-any
    const rnd = seed(k), { id, minPlayers, maxPlayers, roundOptions } = game.info, n = minPlayers + Math.floor(rnd() * (maxPlayers - minPlayers + 1)), rounds = roundOptions ? one(roundOptions, rnd) : game.info.totalRounds, where = `${id} ${k}`;
    const m = new Match(game, n, rounds, { profileGuessMode: one(['unlimited', 'one_per_tip', 'limited'], rnd), profileGuessLimit: 1 + Math.floor(rnd() * 9), quizTimeLimitMs: one([10_000, 20_000, 30_000], rnd) }), everybody = ids(n); let steps = 0;
    while (!m.over) {
      assert.ok(++steps < 6000, `${where} never ends`); const before = JSON.stringify(m.p), who = one(everybody, rnd), old = m.s;
      if (rnd() < 0.2) { const [type, data] = MOVES[id]!(m, rnd), bad = Object.fromEntries(Object.keys(data).map((key) => [key, one(JUNK, rnd)])); try { m.do(who, rnd() < 0.8 ? type : String(one(['x', '__proto__', 'constructor'], rnd)), bad); } catch { m.s = old; } }
      else m.do(who, ...MOVES[id]!(m, rnd));
      if (m.s !== old) { const now = m.s; m.s = old; assert.equal(JSON.stringify(m.p), before, `${where} changed the state of before`); m.s = now; }
      m.wait(one([0, 200, 1_000, 5_000, 20_000], rnd)); if (rnd() < 0.05 && game.setActivePlayers) m.s = game.setActivePlayers(m.s, everybody.filter(() => rnd() < 0.8));
      const p = m.p; for (const [key, v] of Object.entries(p)) if (/Ms$/.test(key)) assert.ok(typeof v === 'number' && v >= 0, `${where} ${key}`); assert.ok(JSON.stringify(p).length < 20_000, where); for (const player of everybody) game.getMobileController(m.s, player);
      m.next();
    }
    for (const s of m.scores) { assert.deepEqual(Object.keys(s).sort(), [...everybody].sort(), where); assert.ok(Object.values(s).every((v) => Number.isInteger(v) && v >= 0 && v <= 2000), where); }
    assert.equal(m.scores.length <= (id === 'code-breaker' ? 10 : id === 'detective' ? 1 : rounds), true, where); if (roundOptions) assert.equal(m.scores.length, rounds, where);
  }
});
