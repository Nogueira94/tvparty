import test from 'node:test';
import assert from 'node:assert/strict';
import {
  threeCluesDefinition as game, BONUS_PER_S, CALL_MS, END_MS, FADE_MS, HANDOVER_MS, PREPARE_MS, TEAMS_MS, worth,
} from '../src/games/three-clues/definition.js';
import { groupSchedule, soloSchedule } from '../src/games/three-clues/schedule.js';
import { secretWords } from '../src/games/three-clues/words.js';
import { clock, one, players, seed } from './helpers.js';

type S = ReturnType<typeof game.initialize>;
const SOLO = { cluesMode: 'individual' };

class Table {
  s: S; pass = clock(); ids: string[];
  constructor(n = 4, times = 2, settings: Record<string, unknown> = {}) {
    this.ids = players(n).map((p) => p.id);
    this.s = game.initialize(players(n), times, settings);
    this.pass(TEAMS_MS); this.tick();
  }
  get p() { return game.getPublicState(this.s); }
  part(id: string | null) { return game.getPrivateState(this.s, id!).part; }
  tick() { this.s = game.tick!(this.s); return this; }
  wait(ms: number) { this.pass(ms); return this.tick(); }
  do(type: string, id = this.p.judgeId!, data: unknown = { wordNo: this.p.wordNo }) { this.s = game.handleAction(this.s, id, { type, data } as never); return this; }
  online(ids: string[]) { this.s = game.setActivePlayers!(this.s, ids); return this; }
  without(...gone: (string | null)[]) { return this.online(this.ids.filter((id) => !gone.includes(id))); }
  team() { return this.p.teams![this.p.turnTeam!].ids; }
  endTurn() { if (this.p.subPhase === 'prepare') this.do('begin'); return this.wait(this.p.totalTimeMs); }
  nextTurn() { this.pass(END_MS); assert.ok(game.isPhaseOver(this.s)); this.s = game.nextPhase(this.s); return this; }
}
const begun = (n = 4, times = 2, settings = {}) => new Table(n, times, settings).do('begin');
const count = (list: string[]) => list.reduce<Record<string, number>>((c, id) => ({ ...c, [id]: (c[id] ?? 0) + 1 }), {});

test('words: plenty, no repeats and short enough for the TV', () => {
  assert.equal(new Set(secretWords.map((w) => w.toLowerCase())).size, secretWords.length);
  assert.ok(secretWords.length >= 200, `${secretWords.length} words`);
  for (const w of secretWords) assert.ok(w.length <= 18 && w === w.trim(), w);
});

test('individual: everybody plays as often, swaps parts and changes partner', () => {
  for (let n = 4; n <= 20; n += 2) for (const times of [1, 2, 3]) for (let k = 0; k < 20; k++) {
    seed(n * 100 + times * 10 + k);
    const ids = players(n).map((p) => p.id), list = soloSchedule(ids, times);
    assert.equal(list.length, (n / 2) * times);
    const played = count(list.flatMap((p) => [p.giverId, p.guesserId]));
    for (const id of ids) assert.equal(played[id], times, `${n} people, ${times}x`);
    const pairs = list.map((p) => [p.giverId, p.guesserId].sort().join('|'));
    assert.equal(new Set(pairs).size, pairs.length, `repeated pair with ${n} people, ${times}x`);
    if (times === 2) for (const id of ids) assert.equal(list.filter((p) => p.giverId === id).length, 1, 'once in each part');
  }
});

test('teams: pairs from the same side, teams alternate and everybody plays', () => {
  for (let n = 4; n <= 20; n += 2) for (const times of [1, 2, 3]) {
    const ids = players(n).map((p) => p.id), teams: [string[], string[]] = [ids.slice(0, n / 2), ids.slice(n / 2)];
    const list = groupSchedule(teams, times, 1);
    list.forEach((p, i) => { assert.equal(p.team, i % 2 ? 0 : 1); assert.ok(p.giverId !== p.guesserId && teams[p.team!].includes(p.giverId) && teams[p.team!].includes(p.guesserId)); });
    assert.equal(list.length % 2, 0);
    const played = count(list.flatMap((p) => [p.giverId, p.guesserId]));
    for (const id of ids) assert.ok(played[id]! >= times && played[id]! <= times + 1, `${id} played ${played[id]} with ${n} people, ${times}x`);
    if (times >= 2) for (const id of ids) assert.ok(list.some((p) => p.giverId === id) && list.some((p) => p.guesserId === id), 'both parts');
  }
});

test('the word only comes out when the giver starts', () => {
  const t = new Table(6);
  assert.deepEqual([t.p.subPhase, t.p.word, t.p.goal, t.p.totalSkips], ['prepare', null, 10, 3]);
  t.do('begin', t.p.guesserId!); assert.equal(t.p.subPhase, 'prepare', 'only the giver starts');
  t.do('begin'); assert.equal(t.p.subPhase, 'live'); assert.ok(secretWords.includes(t.p.word!)); assert.equal(t.p.totalTimeMs, 60_000);
});

test('the faster, the more points: from 300 to 100', () => {
  assert.deepEqual([0, 3000, FADE_MS / 2, FADE_MS, 80_000].map(worth), [300, 260, 200, 100, 100]);
  const t = begun();
  t.do('correct'); t.pass(3000); t.do('correct'); t.pass(20_000); t.do('correct');
  assert.deepEqual(t.p.log.map((w) => w.points), [300, 260, 100]);
  assert.equal(t.p.turnPoints, 660);
});

test('teams: the side scores; individual: only the pair, both with the same points', () => {
  const g = begun(6); const team = g.team(); g.do('correct').endTurn();
  for (const [id, v] of Object.entries(game.getPhaseScores(g.s))) assert.equal(v, team.includes(id) ? 300 : 0);
  assert.equal(g.p.teams![g.p.turnTeam!].score, 300); assert.equal(g.p.scores, null);
  const i = begun(6, 2, SOLO); const pair = [i.p.giverId, i.p.guesserId]; i.do('correct').endTurn();
  for (const [id, v] of Object.entries(game.getPhaseScores(i.s))) assert.equal(v, pair.includes(id) ? 300 : 0);
  assert.deepEqual(i.p.scores, game.getPhaseScores(i.s)); assert.equal(i.p.teams, null);
});

test('reaching the goal ends the turn and pays for the time left', () => {
  const t = begun(4, 2, { cluesWords: 5, cluesTurnMs: 45_000 });
  for (let k = 0; k < 5; k++) { t.pass(3000); t.do('correct'); }
  assert.deepEqual([t.p.subPhase, t.p.right, t.p.word, t.p.bonus, t.p.turnPoints], ['turn_over', 5, null, 30 * BONUS_PER_S, 5 * 260 + 600]);
  assert.ok(!t.p.log.some((w) => w.result === 'time'));
  const s = begun(4, 2, { cluesWords: 5 }); s.do('correct').endTurn(); assert.equal(s.p.bonus, 0, 'no goal, no bonus');
});

test('skip: changes the word, does not count for the goal and runs out', () => {
  const t = begun(4, 2, { cluesSkips: 1 }); const first = t.p.word;
  t.do('skip'); assert.notEqual(t.p.word, first); assert.deepEqual([t.p.skipsLeft, t.p.right, t.p.turnPoints], [0, 0, 0]);
  const second = t.p.word; t.do('skip'); assert.equal(t.p.word, second, 'out of skips, the word stays');
  t.endTurn().nextTurn(); assert.equal(t.p.skipsLeft, 1, 'skips are back next turn');
});

test('undo gives back the word, points, skip and its time, only once', () => {
  const t = begun(); const first = t.p.word;
  t.do('undo'); assert.equal(t.p.word, first, 'nothing to undo');
  t.pass(3000); t.do('correct'); const second = t.p.word; t.pass(3000); t.do('undo');
  assert.deepEqual([t.p.word, t.p.wordMs, t.p.turnPoints, t.p.canUndo], [first, 6000, 0, false]);
  t.do('skip'); assert.deepEqual([t.p.word, t.p.skipsLeft], [second, 2]);
  t.do('undo'); assert.deepEqual([t.p.word, t.p.skipsLeft, t.p.log.length], [first, 3, 0]);
});

test('a double, late or foreign tap does not count, and junk does not break the game', () => {
  const t = begun(6); const data = { wordNo: t.p.wordNo };
  t.do('correct', undefined, data).do('correct', undefined, data).do('skip', undefined, data); assert.equal(t.p.log.length, 1);
  const before = t.s;
  for (const id of t.ids) if (id !== t.p.giverId) for (const type of ['correct', 'skip', 'undo', 'begin', 'swap_guesser']) t.do(type, id);
  for (const d of [null, {}, [], 'x', { wordNo: '2' }]) for (const type of ['correct', 'nada', '__proto__', 'begin']) assert.doesNotThrow(() => t.do(type, undefined, d));
  assert.equal(t.s, before);
  t.pass(60_000); t.do('correct'); assert.equal(t.p.log.length, 1, 'too late does not count');
});

test('options: only the values on offer', () => {
  const p = (s: Record<string, unknown>) => { const t = begun(4, 2, s).p; return [t.mode, t.goal, t.totalTimeMs, t.totalSkips]; };
  assert.deepEqual(p({ cluesMode: 'individual', cluesWords: 15, cluesTurnMs: 90_000, cluesSkips: 5 }), ['individual', 15, 90_000, 5]);
  assert.deepEqual(p({ cluesMode: 'x', cluesWords: 1, cluesTurnMs: '45000', cluesSkips: 0 }), ['group', 10, 60_000, 3]);
});

test('swapping the guesser: a team mate in teams; individually, everybody still plays as often', () => {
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

test('giver\'s phone asleep: the pair swaps parts', () => {
  for (const settings of [{}, SOLO]) {
    const t = new Table(6, 2, settings); const { giverId, guesserId } = t.p;
    t.without(giverId).wait(CALL_MS - 1000); assert.equal(t.p.giverId, giverId);
    t.wait(1000); assert.deepEqual([t.p.giverId, t.p.guesserId], [guesserId, giverId]);
    t.do('begin'); assert.equal(t.p.subPhase, 'live');
  }
  const u = begun(6); u.without(u.p.guesserId).wait(20_000); assert.equal(u.p.judgeId, u.p.giverId, 'the one in the chair may sleep');
});

test('the whole pair offline: a team mate in teams, a skipped turn individually', () => {
  const g = new Table(6); const { giverId, guesserId } = g.p; g.without(giverId, guesserId).wait(CALL_MS);
  assert.ok(g.p.giverId !== giverId && g.team().includes(g.p.giverId!) && g.p.guesserId === guesserId);
  const i = new Table(6, 2, SOLO); i.without(i.p.giverId, i.p.guesserId).wait(CALL_MS).wait(PREPARE_MS);
  assert.deepEqual([i.p.subPhase, i.p.skipped, i.p.turnPoints], ['turn_over', true, 0]);
});

test('giver gone midway: somebody else judges, the pair keeps the points, and they get the buttons back on return', () => {
  for (const [n, settings] of [[4, {}], [6, {}], [6, SOLO]] as const) {
    const t = begun(n, 2, settings); const { giverId, guesserId } = t.p;
    t.without(giverId).wait(HANDOVER_MS); const judge = t.p.judgeId;
    assert.ok(judge !== giverId && judge !== guesserId); assert.deepEqual([t.p.giverId, t.part(judge)], [giverId, 'judge']);
    if (n === 6 && !('cluesMode' in settings)) assert.ok(t.team().includes(judge!), 'preferably a team mate');
    t.do('correct'); assert.equal(t.p.right, 1);
    t.online(t.ids).tick(); assert.equal(t.p.judgeId, giverId);
    t.endTurn(); assert.ok(game.getPhaseScores(t.s)[giverId!]! > 0);
  }
});

test('last individual turn and the guesser left: somebody present steps in', () => {
  const t = new Table(4, 1, SOLO); t.endTurn().nextTurn(); const gone = t.p.guesserId;
  assert.equal(t.p.canSwap, false); t.without(gone); assert.equal(t.p.canSwap, true);
  t.do('swap_guesser'); assert.ok(![gone, t.p.giverId].includes(t.p.guesserId));
});

test('nobody presses start: it starts by itself', () => assert.equal(new Table().wait(PREPARE_MS).p.subPhase, 'live'));

test('all night long: out of words, reshuffle without repeating the last one', () => {
  const t = begun(20, 3, { cluesWords: 15, cluesSkips: 5 }); let last = t.p.word, played = 0;
  for (;;) {
    while (t.p.subPhase === 'live') { t.do(t.p.skipsLeft ? 'skip' : 'correct'); played++; if (t.p.word) { assert.notEqual(t.p.word, last); last = t.p.word; } }
    if (game.isGameOver(t.s)) break;
    t.nextTurn().do('begin'); last = t.p.word;
  }
  assert.ok(played > secretWords.length, `${played} words played`);
});

test('500 random games end with the right score', () => {
  for (let n = 1; n <= 500; n++) {
    const rnd = seed(n), solo = n % 2 === 0;
    const t = new Table(4 + 2 * Math.floor(rnd() * 9), one([1, 2, 3], rnd), { cluesMode: solo ? 'individual' : 'group', cluesTurnMs: one([45_000, 90_000], rnd), cluesWords: one([5, 10, 15], rnd), cluesSkips: one([1, 3, 5], rnd) });
    let steps = 0; const sum: Record<string, number> = {};
    for (;;) {
      assert.ok(++steps < 6000, `seed ${n}: never ends`);
      const p = t.p;
      if (p.subPhase !== 'live') assert.equal(p.word, null, `seed ${n}: word at the wrong time`);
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
