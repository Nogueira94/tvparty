import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { GameDefinition } from '@tv-party-games/shared';
import { deal, fill, itemsOf } from '../src/content/deck.js';
import type { Deck } from '../src/content/deck.js';
import { decks } from '../src/content/decks.js';
import { ContentStore } from '../src/content/store.js';
import type { MatchRecord } from '../src/content/store.js';
import { gameRegistry } from '../src/games/registry.js';
import { Room } from '../src/engine/room.js';
import { quizDeck } from '../src/games/quiz-battle/questions.js';
import { profileDeck } from '../src/games/profile/subjects.js';
import { normalize } from '../src/games/text.js';
import { players, seed } from './helpers.js';

const quiet = () => {};
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
const until = async (what: string, fn: () => boolean) => { for (let i = 0; i < 200; i++) { if (fn()) return; await pause(10); } throw new Error(`never: ${what}`); };
const question = (n: number) => ({ id: `new-${n}`, text: `Pergunta ${n}?`, options: ['A', 'B', 'C', 'D'], correctIndex: n % 4, category: 'Teste', difficulty: 'easy' });
const questions = (n: number) => Array.from({ length: n }, (_, i) => question(i));
const reset = () => { for (const d of decks) fill(d, []); };
const match = (id = 'm1'): MatchRecord => ({ id, tv: null, game: 'quiz-battle', players: 2, rounds: 5, settings: {}, startedAt: '', endedAt: '', finished: true, played: [] });

/** A store outside the repository, as badly behaved as a test wants. `box` is shared with it. */
async function outside(box: Record<string, unknown>, text?: string) {
  const dir = await mkdtemp(join(tmpdir(), 'tvpg-store-')), name = `box${Math.random()}`;
  (globalThis as Record<string, unknown>)[name] = box;
  const module = join(dir, 'store.mjs');
  await writeFile(module, text ?? `const box = globalThis['${name}']; export const contract = box.contract ?? 1;
    export const load = async () => { if (box.down) throw new Error('down'); if (box.stuck) await new Promise(() => {}); return box.decks ?? {}; };
    export const seen = async () => { if (box.down) throw new Error('down'); if (box.stuck) await new Promise(() => {}); return box.seen ?? {}; };
    export const record = async (m) => { if (box.down) throw new Error('down'); (box.saved ??= []).push(m); };`);
  return { module, cache: join(dir, 'deep', 'cache.json'), decks, log: quiet, retryMs: 20, reloadMs: 40, patienceMs: 60 };
}

test('the starter sets would pass their own inspection, and every key is unique', () => {
  for (const d of decks as Deck<unknown>[]) {
    assert.ok(gameRegistry.has(d.id), d.id);
    assert.ok(d.starter.length >= d.min, d.id);
    assert.equal(new Set(d.starter.map((x) => d.key(x))).size, d.starter.length, d.id);
    for (const x of d.starter) { const back = d.read(JSON.parse(JSON.stringify(d.write ? d.write(x) : x))); assert.ok(back, `${d.id}: ${JSON.stringify(x).slice(0, 80)}`); assert.equal(d.key(back), d.key(x)); assert.ok(d.key(x).length <= 120); }
  }
});

test('no clue of a profile gives the answer away', () => {
  const words = (text: string) => ` ${normalize(text).split(/[^a-z0-9]+/).filter(Boolean).join(' ')} `;
  for (const { answer, aliases = [], clues } of profileDeck.starter) for (const name of [answer, ...aliases]) for (const clue of clues) assert.ok(!words(clue).includes(words(name)), `${answer}: ${clue}`);
});

test('what comes from outside: only what is well formed, and only if it is enough', () => {
  reset();
  assert.deepEqual(fill(quizDeck as Deck<unknown>, questions(15)), { kept: 15, refused: 0 }); assert.equal(itemsOf(quizDeck).length, 15);
  assert.deepEqual(fill(quizDeck as Deck<unknown>, questions(14)), { kept: 0, refused: 0 }); assert.equal(itemsOf(quizDeck), quizDeck.starter);
  const bad = [null, 7, 'x', [], {}, { ...question(1), correctIndex: 4 }, { ...question(1), correctIndex: '1' }, { ...question(1), options: ['A', 'a', 'B', 'C'] }, { ...question(1), options: ['A', 'B', 'C'] }, { ...question(1), text: ' com espaço' }, { ...question(1), text: 'x'.repeat(161) }, { ...question(1), difficulty: 'impossible' }, question(3)];
  assert.deepEqual(fill(quizDeck as Deck<unknown>, [...questions(20), ...bad]), { kept: 20, refused: bad.length }, 'the last one is repeated');
  for (const d of decks) for (const junk of [undefined, null, 'x', 3, {}, [null], [[]], [{}]]) { fill(d, junk); assert.equal(itemsOf(d), d.starter); }
});

test('dealing: first what this TV never had, then what it had longest ago', () => {
  reset(); seed(5); const keys = quizDeck.starter.map((q) => q.id), dealt = (seen: string[]) => deal(quizDeck, seen).map((q) => q.id);
  assert.deepEqual([...dealt([])].sort(), [...keys].sort());
  const seen = keys.slice(0, 12), got = dealt(seen); assert.equal(got.length, 20);
  assert.deepEqual([...got.slice(0, 8)].sort(), keys.slice(12).sort()); assert.deepEqual([...got.slice(8, 14)].sort(), seen.slice(0, 6).sort());
  assert.equal(dealt(['gone', ...keys]).length, 20, 'something that is no longer there does no harm');
});

test('two matches in a row never repeat while there is something new', () => {
  reset(); const rnd = seed(3);
  for (const d of decks) {
    const game = gameRegistry.get(d.id) as GameDefinition, room = new Room({ code: 'ABCD', hostSocketId: 'x' }), ids = players(6);
    let before: string[] = [];
    for (let night = 0; night < 2; night++) {
      let s = game.initialize(ids, Math.min(...(game.info.roundOptions ?? [game.info.totalRounds])), {}, room.seen.get(d.id)); const played = new Set<string>();
      const look = () => { for (const p of game.getPlayed!(s)) { assert.ok(p.hits <= p.answers && p.hits >= 0); played.add(p.key); } };
      look(); if (['quiz-battle', 'profile', 'stop'].includes(d.id)) for (let i = 0; i < 4; i++) { s = game.nextPhase(s); look(); }
      if (d.id === 'three-clues' || d.id === 'napkin-draw' || d.id === 'hot-or-cold') {
        // The top of the pile is what would be played next
        const { deck } = s as { deck: unknown[] }; for (const x of deck.slice(0, 10)) played.add(d.key(x));
      }
      assert.ok(played.size >= 5, `${d.id}: ${played.size}`); assert.deepEqual(before.filter((k) => played.has(k)), [], d.id);
      room.remember(d.id, [...played]); before = [...played];
    }
    assert.ok(rnd() >= 0);
  }
});

test('a room remembers: other nights first, tonight last', () => {
  const room = new Room({ code: 'ABCD', hostSocketId: 'x' });
  room.remember('g', ['a', 'b']); room.remember('g', ['c', 'a']); assert.deepEqual(room.seen.get('g'), ['b', 'c', 'a']);
  room.recall({ g: ['x', 'a', 'y'], h: ['z'] }); assert.deepEqual([room.seen.get('g'), room.seen.get('h')], [['x', 'y', 'b', 'c', 'a'], ['z']]);
});

test('the store: loads, keeps a copy, notices what is new, and saves matches', async () => {
  reset(); const box: Record<string, unknown> = { decks: { 'quiz-battle': questions(16), unknown: [1] }, seen: { 'quiz-battle': ['q1'], bad: 7 } }, options = await outside(box), store = new ContentStore(options);
  await store.start(); assert.equal(itemsOf(quizDeck).length, 16); assert.equal((JSON.parse(await readFile(options.cache, 'utf8')) as Record<string, unknown[]>)['quiz-battle']!.length, 16);
  assert.deepEqual(await store.seen('tv'), { 'quiz-battle': ['q1'] });
  box.decks = { 'quiz-battle': questions(18) }; await until('new content', () => itemsOf(quizDeck).length === 18);
  store.record(match()); await until('saved', () => (box.saved as unknown[] | undefined)?.length === 1); await store.close();
});

test('the store is down: the copy, then the starter set, and it comes back by itself', async () => {
  reset(); const box: Record<string, unknown> = { decks: { 'quiz-battle': questions(17) } }, options = await outside(box); const first = new ContentStore(options); await first.start(); await first.close();
  reset(); box.down = true; const store = new ContentStore(options); await store.start(); assert.equal(itemsOf(quizDeck).length, 17, 'from the copy'); assert.deepEqual(await store.seen('tv'), {});
  const ids = [...'abcdefghijkl']; for (const id of ids) { store.record(match(id)); await pause(5); } await pause(50); box.down = false;
  await until('all of them saved, in order', () => (box.saved as MatchRecord[] | undefined)?.map((m) => m.id).join() === ids.join()); await store.close();
  reset(); box.down = true; const bare = new ContentStore({ ...options, cache: undefined }); await bare.start(); assert.equal(itemsOf(quizDeck), quizDeck.starter); await bare.close();
  await writeFile(options.cache, '{"quiz-battle": [{"id'); const torn = new ContentStore(options); await torn.start(); assert.equal(itemsOf(quizDeck), quizDeck.starter, 'half a copy is no copy'); await torn.close();
});

test('the store goes away between two rounds: a match is saved as soon as it is back', async () => {
  reset(); const box: Record<string, unknown> = { decks: {} }, store = new ContentStore({ ...(await outside(box)), reloadMs: 60_000 }); await store.start();
  box.down = true; store.record(match('late')); await pause(50); assert.equal(box.saved, undefined); box.down = false;
  await until('saved', () => (box.saved as MatchRecord[] | undefined)?.[0]?.id === 'late'); await store.close();
});

test('leaving waits for the match that is being saved', async () => {
  reset(); const box: Record<string, unknown> = { decks: {} }, text = `const box = globalThis.__slow; export const contract = 1; export const load = async () => ({}); export const seen = async () => ({});
    export const record = async (m) => { await new Promise((r) => setTimeout(r, 30)); (box.saved ??= []).push(m.id); }; export const close = async () => { box.closed = box.saved?.join(); };`;
  (globalThis as Record<string, unknown>)['__slow'] = box; const store = new ContentStore(await outside({}, text)); await store.start();
  store.record(match('one')); store.record(match('two')); await store.close(); assert.equal(box.closed, 'one,two');
});

test('leaving gives every match a chance, even right after one is refused', async () => {
  reset(); const box: Record<string, unknown> = { decks: {} }, text = `const box = globalThis.__last; let n = 0; export const contract = 1; export const load = async () => ({}); export const seen = async () => ({});
    export const record = async (m) => { if (m.id === 'bad' || n++ % 3 === 0) throw new Error('refused'); (box.saved ??= []).push(m.id); };`;
  (globalThis as Record<string, unknown>)['__last'] = box; const store = new ContentStore({ ...(await outside({}, text)), retryMs: 60_000 }); await store.start();
  for (const id of ['a', 'bad', 'b', 'c', 'd', 'e']) store.record(match(id)); await store.close(); assert.deepEqual((box.saved as string[]).sort(), ['a', 'b', 'c', 'd', 'e']);
});

test('a match that is always refused does not hold the others for ever', async () => {
  reset(); const box: Record<string, unknown> = { decks: {} }, text = `const box = globalThis.__picky; export const contract = 1; export const load = async () => ({}); export const seen = async () => ({});
    export const record = async (m) => { if (m.id === 'bad') throw new Error('refused'); (box.saved ??= []).push(m.id); };`;
  (globalThis as Record<string, unknown>)['__picky'] = box; const store = new ContentStore(await outside({}, text)); await store.start();
  store.record(match('bad')); store.record(match('good')); await until('the good one', () => (box.saved as string[] | undefined)?.join() === 'good'); await store.close();
});

test('the store is stuck, wrong or absent: nobody waits and nothing breaks', async () => {
  reset(); const stuck = new ContentStore(await outside({ stuck: true })), from = Date.now(); await stuck.start(); assert.deepEqual(await stuck.seen('tv'), {}); assert.ok(Date.now() - from < 1500); await stuck.close();
  for (const box of [{ contract: 2, decks: { 'quiz-battle': questions(20) } }, { decks: null }, { decks: 'x' }, { decks: { 'quiz-battle': 'x' } }]) { const s = new ContentStore(await outside(box)); await s.start(); assert.equal(itemsOf(quizDeck), quizDeck.starter); await s.close(); }
  for (const text of ['throw new Error("boom")', 'not javascript at all', '']) { const s = new ContentStore(await outside({}, text)); await s.start(); s.record(match()); assert.equal(itemsOf(quizDeck), quizDeck.starter); await s.close(); }
  const none = new ContentStore({ decks, log: quiet }); await none.start(); none.record(match()); assert.deepEqual(await none.seen('tv'), {}); await none.close();
});
