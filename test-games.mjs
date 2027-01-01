/**
 * End-to-end protocol tests, played by fake TVs and phones over real sockets.
 *
 *   node test-games.mjs              against http://localhost:3001
 *   SERVER_URL=http://localhost:3011 node test-games.mjs [filter]
 *
 * Every scenario has its own room, so they all run at once (about 70 s, set by
 * the longest game timers).
 */
import { createRequire } from 'node:module';
import { answer, join } from './apps/server/test/keg-solver.mjs';
const { io } = createRequire(new URL('./apps/web/package.json', import.meta.url))('socket.io-client');

const SERVER = process.env.SERVER_URL ?? 'http://localhost:3001';
const FILTER = (process.argv[2] ?? '').toLowerCase();
const FACES = ['beer', 'pizza', 'rocket', 'star', 'ghost', 'crown', 'fire'];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const open = new Set();

/** A socket that remembers everything it was told. */
class Client {
  constructor(label) {
    this.label = label;
    this.log = [];
    this.s = io(SERVER, { transports: ['websocket'], forceNew: true });
    open.add(this.s);
    this.s.onAny((event, data) => {
      this.log.push({ event, data });
      if (event === 'room:sync') { this.room = data.room; this.id = data.myPlayerId; this.sync = data; this.secret = data.secret ?? this.secret; }
      if (event === 'room:phase-changed') this.room = data.room;
      if (event === 'game:countdown') { this.over = this.results = this.state = this.priv = null; }
      if (event === 'game:state') { this.state = data; this.pub = data.publicState; this.results = null; }
      if (event === 'game:private') this.priv = data.privateState ?? data.state ?? data;
      if (event === 'game:phase-results') { this.results = data; this.pub = data.publicState; }
      if (event === 'game:over') this.over = data;
    });
  }
  ask(event, ...args) {
    if (event === 'room:reconnect') this.secret = args[0].secret; // a browser keeps it too: it does not come again
    return new Promise((res, rej) => this.s.timeout(4000).emit(event, ...args, (e, r) => (e ? rej(new Error(`${this.label}: no reply to ${event}`)) : res(r))));
  }
  act(type, data) { return this.ask('game:action', { type, data }); }
  async until(what, fn, ms = 9000) {
    for (const end = Date.now() + ms; Date.now() < end; await sleep(25)) if (fn()) return;
    throw new Error(`${this.label}: timed out waiting for ${what}`);
  }
  saw(event) { return this.log.some((l) => l.event === event); }
  drop() { this.s.disconnect(); }
}

function check(ok, what) { if (!ok) throw new Error(what); }
function same(got, want, what) { check(JSON.stringify(got) === JSON.stringify(want), `${what}: got ${JSON.stringify(got)}, wanted ${JSON.stringify(want)}`); }

async function table(gameId, count) {
  const tv = new Client('tv');
  const res = await tv.ask('room:create', { hostName: 'TV', hostAvatarId: 'beer' });
  check(res.ok && /^[A-HJ-NP-Z]{4}$/.test(res.code), 'room code is four clear letters');
  tv.code = res.code;
  const players = [];
  for (let i = 0; i < count; i++) players.push(await seat(res.code, `P${i + 1}`, i));
  if (gameId) check((await tv.ask('host:select-game', { gameId })).ok, 'game selected');
  return { tv, players, code: res.code };
}
async function seat(code, name, i = 0) {
  const c = new Client(name);
  const r = await c.ask('room:join', { code, name, avatarId: FACES[i % FACES.length] });
  check(r.ok, `${name} joined: ${r.error}`);
  await c.until('sync', () => c.id);
  return c;
}
async function start(t, opts = {}) {
  const r = await t.tv.ask('host:start-game', opts);
  check(r.ok, `started: ${r.error}`);
  await t.tv.until('first state', () => t.tv.state);
}
const next = async (t) => { const r = await t.tv.ask('host:next'); check(r.ok, `next: ${r.error}`); };
/** From now on, by the time an action of this phone returns, the TV has heard of it too: each has its own connection. */
const follow = (t, p) => { const act = p.act.bind(p); p.act = async (...x) => { const answer = await act(...x); await t.tv.act('nothing'); return answer; }; return p; };
const leaks = (c, key) => c.log.some((l) => l.event === 'game:state' && l.data.publicState[key] != null);

/** Six neighbours who have all seen their roles. */
async function village() {
  const t = await table('sleeping-village', 6);
  await start(t, { settings: { villageDebateMs: 60_000 } });
  for (const p of t.players) { await p.until('role', () => p.priv?.myRole); p.role = p.priv.myRole; }
  same(t.players.map((p) => p.role).sort(), ['fool', 'hunter', 'seer', 'villager', 'villager', 'wolf'], 'roles dealt');
  for (const p of t.players) await p.act('ready');
  return { t, all: t.players, by: (role) => t.players.filter((p) => p.role === role) };
}

/** The wolf takes `victim` in the night, and everybody left votes for `accused`. */
async function villageDay(t, all, victim, accused, atDawn = () => {}) {
  const living = () => all.filter((x) => t.tv.pub.aliveIds.includes(x.id)), notMe = (p, who) => (p === who ? living().find((x) => x !== who) : who).id; // the dead get no votes
  await t.tv.until('night', () => t.tv.pub.subPhase === 'night', 15000);
  for (const p of all) await p.act('pick', { targetId: notMe(p, victim) });
  await t.tv.until('the news', () => t.tv.pub.news, 15000); atDawn();
  await t.tv.until('debate', () => t.tv.pub.subPhase === 'debate', 15000);
  for (const p of living()) await p.act('ready');
  await t.tv.until('vote', () => t.tv.pub.subPhase === 'voting');
  for (const p of living()) await p.act('vote', { targetId: notMe(p, accused) });
}

/** What a perfect finger would send in Saideira. */
function solve(c) {
  switch (c.kind) {
    case 'fill': return c.line; case 'toast': return 0; case 'fly': return c.hits; case 'bottle': return c.count; case 'odd_one': return c.odd; case 'boss_says': return c.who === 'caneco'; case 'hands_off': return false;
    case 'bill': return c.options.indexOf(c.terms.reduce((a, b) => a + b, 0)); default: return c.spots.length;
  }
}

// ── Powder Keg: a team that only knows what its phones show ──
const crew = (t, k) => { const { barrelId, manualIds } = t.tv.pub.teams[k], at = (id) => t.players.find((p) => p.id === id); return { hands: at(barrelId), readers: manualIds.map(at) }; };
const page = (readers, kind) => { const all = readers.map((p) => p.priv.pages.find((x) => x.kind === kind)); return all.length > 1 ? join(...all) : all[0]; };
const lit = (t, round, ms = 20_000) => t.tv.until(`round ${round} live`, () => t.tv.pub.round === round && t.tv.pub.subPhase === 'live', ms);
async function ready(t, k) { const { hands, readers } = crew(t, k); await hands.until('the barrel', () => hands.priv?.modules.length); for (const r of readers) await r.until('the manual', () => r.priv?.pages.length); return { hands, readers }; }
/** Does what the manual says with one module, or with all of them. */
async function defuse(t, k, only) {
  const { hands, readers } = await ready(t, k), n = hands.priv.modules.length;
  for (let i = only ?? 0; i < (only === undefined ? n : only + 1); i++) for (let guard = 0; t.tv.pub.subPhase === 'live' && hands.priv.modules[i] && !hands.priv.modules[i].solved; guard++) {
    check(guard < 20, 'never solved'); const view = hands.priv.modules[i], was = JSON.stringify(view), what = page(readers, view.kind);
    if (view.kind !== 'valve') await hands.act('touch', { module: i, at: answer(view, what) });
    else {
      await hands.act('hold', { module: i }); await hands.until('the lamp', () => hands.priv.modules[i].lamp !== null); const at = answer(hands.priv.modules[i], what);
      await sleep(1000 + (at - 1) * 1200 + 500); await hands.act('release', { module: i, at });
    }
    await hands.until('progress', () => JSON.stringify(hands.priv.modules[i] ?? null) !== was);
  }
}
/** Touches something that is surely wrong. */
async function blunder(t, k) {
  const { hands, readers } = await ready(t, k), i = hands.priv.modules.findIndex((m) => !m.solved && m.kind !== 'valve'), view = hands.priv.modules[i], right = answer(view, page(readers, view.kind)), used = view.open ?? view.pressed ?? [];
  const before = t.tv.pub.teams[k].errors; await hands.act('touch', { module: i, at: [0, 1, 2, 3].find((x) => x !== right && !used.includes(x)) }); await t.tv.until('the mistake', () => t.tv.pub.teams[k].errors === before + 1); await sleep(750);
}

const tests = {
  async 'room: join rules'() {
    const { tv, players: [a], code } = await table('quiz-battle', 1);
    const x = new Client('x');
    check(!(await x.ask('room:join', { code: 'ZZZZ', name: 'X', avatarId: 'beer' })).ok, 'unknown room refused');
    check(!(await x.ask('room:join', { code, name: '   ', avatarId: 'beer' })).ok, 'blank name refused');
    check(!(await x.ask('room:join', { code, name: 'X', avatarId: 'nope' })).ok, 'unknown face refused');
    const one = await x.ask('room:join', { code: code.toLowerCase(), name: 'P1', avatarId: 'beer' });
    const two = await x.ask('room:join', { code, name: 'P1', avatarId: 'beer' });
    check(one.ok && one.playerId === two.playerId, 'double tap joins once');
    same(two.room.players.length, 2, 'players in room');
    check(new Set(two.room.players.map((p) => p.name)).size === 2, 'same name is told apart');
    check(!two.room.players.some((p) => p.id === tv.id), 'the TV is not a player');
    check(!(await a.ask('host:start-game', {})).ok, 'a phone cannot start the game');
    check(!(await a.ask('host:select-game', { gameId: 'profile' })).ok, 'a phone cannot pick the game');
  },

  async 'room: twenty seats, no more'() {
    const { tv, code } = await table('quiz-battle', 20);
    const x = new Client('x');
    check(!(await x.ask('room:join', { code, name: 'Late', avatarId: 'beer' })).ok, '21st refused');
    await tv.ask('host:select-game', { gameId: 'detective' });
    check(!(await tv.ask('host:start-game', {})).ok, 'Detective refuses 20 players');
  },

  async 'room: start and cancel guards'() {
    const t = await table(null, 1);
    check(!(await t.tv.ask('host:start-game', {})).ok, 'no game, no start');
    await t.tv.ask('host:select-game', { gameId: 'quiz-battle' });
    check(!(await t.tv.ask('host:start-game', {})).ok, 'quiz needs two');
    t.players.push(await seat(t.code, 'P2', 1));
    check(!(await t.tv.ask('host:next')).ok, 'nothing to advance');
    const [one, two] = await Promise.all([t.tv.ask('host:start-game', { rounds: 9999 }), t.tv.ask('host:start-game', {})]);
    check(one.ok && !two.ok, 'double press starts one game');
    check(!(await t.tv.ask('host:select-game', { gameId: 'profile' })).ok, 'no switching mid-game');
    await t.tv.until('state', () => t.tv.state);
    same(t.tv.pub.totalQuestions, 10, 'silly round count falls back to default');
    check((await t.tv.ask('host:cancel-game')).ok, 'cancelled');
    same([t.tv.room.phase, t.tv.room.currentGameId], ['library', 'quiz-battle'], 'back in lobby, game kept');
    const n = t.tv.log.length; await sleep(1500);
    check(!t.tv.log.slice(n).some((l) => l.event.startsWith('game:')), 'cancelled game stays silent');
    await start(t, { rounds: 5 });
    same(t.tv.pub.totalQuestions, 5, 'restart works');
  },

  async 'room: drop, return, leave, close'() {
    const t = await table('quiz-battle', 3);
    const [a, b, c] = t.players;
    await start(t);
    a.drop();
    await t.tv.until('drop notice', () => t.tv.saw('room:player-disconnected'));
    await b.act('answer', { optionIndex: 0 });
    await c.act('answer', { optionIndex: 0 });
    await t.tv.until('results without the absent player', () => t.tv.results, 3000);
    const a2 = new Client('a2');
    check((await a2.ask('room:reconnect', { code: t.code, playerId: a.id, secret: a.secret })).ok, 'phone returns');
    await a2.until('results for the returning phone', () => a2.results);
    await next(t);
    await a2.until('next question', () => a2.state);
    t.tv.drop();
    await b.until('TV-down notice', () => b.log.some((l) => l.event === 'room:host-status' && !l.data.connected));
    const tv2 = new Client('tv2');
    check((await tv2.ask('room:reconnect', { code: t.code, playerId: t.tv.id, secret: t.tv.secret })).ok, 'TV returns');
    await tv2.until('state for the returning TV', () => tv2.state);
    await b.ask('room:leave');
    await tv2.until('leave notice', () => tv2.saw('room:player-left'));
    check(!(await new Client('b2').ask('room:reconnect', { code: t.code, playerId: b.id, secret: b.secret })).ok, 'who leaves does not come back alone');
    const b2 = new Client('b2');
    same((await b2.ask('room:join', { code: t.code, name: 'P2', avatarId: 'pizza', seat: { playerId: b.id, secret: b.secret } })).playerId, b.id, 'the same phone is the same person');
    await b2.until('the match', () => b2.results ?? b2.state);
    await tv2.ask('room:leave');
    await c.until('closed notice', () => c.saw('room:closed'));
    check(!(await new Client('z').ask('room:join', { code: t.code, name: 'Z', avatarId: 'beer' })).ok, 'closed room is gone');
  },

  async 'room: latecomers watch, then play'() {
    const t = await table('code-breaker', 1);
    await start(t);
    const late = await seat(t.code, 'Late', 3);
    await late.until('state', () => late.state);
    check(!late.state.participants.includes(late.id), 'latecomer is a spectator');
    check(!(await late.act('submit_guess', { guess: [0, 0, 0, 0] })).ok, 'spectator cannot act');
    await t.tv.ask('host:cancel-game');
    await start(t);
    check(t.tv.state.participants.includes(late.id), 'plays in the next game');
  },

  async 'quiz: scoring to the end'() {
    const t = await table('quiz-battle', 3);
    const [a, b, c] = t.players;
    await start(t, { rounds: 5 });
    const total = { [a.id]: 0, [b.id]: 0, [c.id]: 0 };
    const seen = new Set();
    for (let q = 0; q < 5; q++) {
      check(!t.tv.pub.revealData, 'answer hidden while playing');
      seen.add(t.tv.pub.question.id);
      check(!(await a.act('answer', { optionIndex: 7 })).ok || !t.tv.pub.answeredIds.includes(a.id), 'nonsense option ignored');
      await a.act('answer', { optionIndex: q % 4 });
      await a.act('answer', { optionIndex: (q + 1) % 4 });
      await b.act('answer', { optionIndex: (q + 1) % 4 });
      if (q === 0) await sleep(1200);
      await c.act('answer', { optionIndex: (q + 2) % 4 });
      await t.tv.until('results', () => t.tv.results);
      const { revealData } = t.tv.pub;
      for (const [i, p] of t.players.entries()) {
        const right = (q + i) % 4 === revealData.correctIndex;
        const pts = t.tv.results.phaseScores[p.id];
        check(right ? pts > 0 && pts <= 1000 : pts === 0, `${p.label} q${q + 1}: right=${right} pts=${pts}`);
        total[p.id] += pts;
      }
      same(Object.fromEntries(t.tv.results.players.map((p) => [p.id, p.score])), total, 'running totals');
      await next(t);
      await t.tv.until('next question or end', () => t.tv.over || t.tv.state && !t.tv.results);
    }
    await t.tv.until('game over', () => t.tv.over);
    same(seen.size, 5, 'no repeated question');
    const best = Math.max(...Object.values(total));
    for (const p of t.tv.over.players) same(p.wins, best > 0 && p.score === best ? 1 : 0, `${p.name} wins`);
    check((await t.tv.ask('host:select-game', { gameId: 'quiz-battle' })).ok, 'replay goes through the lobby');
    check(t.tv.room.players.every((p) => p.score === 0) && t.tv.room.players.some((p) => p.wins > 0) === best > 0, 'scores reset, trophies stay');
    t.tv.state = null;
    await start(t);
  },

  async 'quiz: the next match brings other questions'() {
    const t = await table('quiz-battle', 2), asked = [];
    for (let match = 0; match < 2; match++) {
      await start(t, { rounds: 5 });
      for (let q = 0; q < 5; q++) {
        asked.push(t.tv.pub.question.id);
        for (const p of t.players) await p.act('answer', { optionIndex: 0 });
        await t.tv.until('results', () => t.tv.results);
        await next(t);
        await t.tv.until('next question or end', () => t.tv.over || t.tv.state && !t.tv.results);
      }
      await t.tv.until('game over', () => t.tv.over);
      check((await t.tv.ask('host:select-game', { gameId: 'quiz-battle' })).ok, 'back to the lobby');
      t.tv.state = null;
    }
    same(new Set(asked).size, 10, 'different questions');
  },

  async 'a TV that says nonsense about itself still gets a room'() {
    for (const tvId of [undefined, null, 7, '', 'x', {}, ['a'], 'z'.repeat(5000), "'; --"]) {
      const tv = new Client('tv');
      check((await tv.ask('room:create', { hostName: 'TV', hostAvatarId: 'beer', tvId })).ok, `room with ${String(tvId).slice(0, 20)}`);
      tv.drop();
    }
  },

  async 'quiz: time runs out'() {
    const t = await table('quiz-battle', 2);
    await start(t, { settings: { quizTimeLimitMs: 10000 } });
    same(t.tv.pub.totalTimeMs, 10000, 'chosen time limit');
    await t.tv.until('timeout results', () => t.tv.results, 13000);
    same(Object.values(t.tv.results.phaseScores), [0, 0], 'silence scores zero');
  },

  async 'code-breaker: solve it with only public hints'() {
    const t = await table('code-breaker', 2);
    await start(t);
    const [a, b] = t.players;
    check(!(await a.act('submit_guess', { guess: [0, 9, 0, 0] })).ok || t.tv.pub.guesses.length === 0, 'unknown cap ignored');
    const score = (g, s) => {
      const exact = g.filter((x, i) => x === s[i]).length;
      let common = 0;
      for (let k = 0; k < 6; k++) common += Math.min(g.filter((x) => x === k).length, s.filter((x) => x === k).length);
      return `${exact},${common - exact}`;
    };
    let left = Array.from({ length: 1296 }, (_, i) => [i % 6, Math.floor(i / 6) % 6, Math.floor(i / 36) % 6, Math.floor(i / 216)]);
    let guess = [0, 0, 1, 1];
    for (let n = 1; !t.tv.over && n <= 10; n++) {
      const who = n % 2 ? a : b;
      check((await who.act('submit_guess', { guess })).ok, 'guess taken');
      await t.tv.until('results', () => t.tv.results);
      const g = t.tv.pub.guesses.at(-1);
      same([g.attempt, g.submittedBy], [n, who.id], 'board row');
      left = left.filter((s) => score(guess, s) === `${g.exact},${g.partial}`);
      check(left.length > 0, 'hints are consistent');
      if (g.exact === 4) {
        same(t.tv.pub.secretCode, guess, 'secret shown once opened');
        same(t.tv.results.phaseScores, { [a.id]: (11 - n) * 100, [b.id]: (11 - n) * 100 }, 'whole team scores');
      } else check(t.tv.pub.secretCode == null, 'secret hidden until the end');
      await next(t);
      await t.tv.until('advance', () => t.tv.over || !t.tv.results);
      guess = left[0];
    }
    check(t.tv.over, 'solved within ten');
  },

  async 'code-breaker: ten misses lose without leaking'() {
    const t = await table('code-breaker', 1);
    await start(t);
    const [a] = t.players;
    // Fixed fillers can only win by fluke (1 in 324); then the scenario simply ends early
    for (let n = 1; n <= 10; n++) {
      check(!leaks(t.tv, 'secretCode') && !leaks(a, 'secretCode'), 'secret never broadcast while playing');
      await a.act('submit_guess', { guess: n % 2 ? [0, 0, 0, 0] : [5, 5, 5, 5] });
      await t.tv.until('results', () => t.tv.results);
      if (t.tv.pub.won) return;
      if (n < 10) check(t.tv.pub.secretCode == null, 'hidden between attempts');
      await next(t);
      await t.tv.until('advance', () => t.tv.over || !t.tv.results);
    }
    await t.tv.until('over', () => t.tv.over);
    same([t.tv.over.players[0].score, t.tv.over.players[0].wins], [0, 0], 'no points, no trophy');
  },

  async 'profile: wrong, limited and right guesses'() {
    const t = await table('profile', 2);
    const [a, b] = t.players;
    await start(t, { rounds: 5, settings: { profileGuessMode: 'limited', profileGuessLimit: 3 } });
    same(t.tv.pub.revealedClues.length, 1, 'one clue at first');
    check(t.tv.pub.roundAnswer == null, 'answer hidden');
    for (let i = 1; i <= 3; i++) {
      await a.act('submit_guess', { guess: `zzz${i}` });
      await a.until('private feedback', () => a.priv?.wrongCount === i);
    }
    same([a.priv.lastWrongGuess, a.priv.guessesRemaining], ['zzz3', 0], 'feedback and limit');
    await a.act('submit_guess', { guess: 'zzz4' });
    same(t.tv.pub.attempts[a.id], 3, 'fourth guess is not counted');
    check(!JSON.stringify(b.log).includes('zzz'), 'wrong guesses stay private');
    same(t.tv.pub.attempts[b.id] ?? 0, 0, 'the other player is untouched');
  },

  async 'profile: next clue costs points'() {
    const t = await table('profile', 2);
    await start(t, { settings: { profileGuessMode: 'one_per_tip' } });
    const [a] = t.players;
    await a.act('submit_guess', { guess: 'zzz' });
    await a.until('blocked', () => a.priv?.hasGuessedThisTip);
    await t.tv.until('second clue', () => t.tv.pub.revealedClues.length === 2, 33000);
    await a.until('unblocked by the new clue', () => a.priv && !a.priv.hasGuessedThisTip, 2000);
  },

  async 'detective: full case'() {
    const t = await table('detective', 4);
    await start(t);
    await sleep(100);
    const roles = Object.fromEntries(t.players.map((p) => [p.priv.myRole, p]));
    same(t.players.map((p) => p.priv.myRole).sort(), ['culprit', 'detective', 'witness', 'witness'], 'roles dealt');
    const det = roles.detective;
    const others = t.players.filter((p) => p !== det);
    await t.tv.until('investigation', () => t.tv.pub.subPhase === 'investigation', 13000);
    await others[0].act('pick_suspect', { suspectId: others[1].id });
    check(!t.tv.pub.currentSuspectId, 'only the detective picks');
    await det.act('pick_suspect', { suspectId: det.id });
    check(!t.tv.pub.currentSuspectId, 'no interrogating yourself');
    for (let i = 0; i < t.tv.pub.totalRounds; i++) {
      const s = others[i % others.length];
      await det.act('pick_suspect', { suspectId: s.id });
      await det.act('ask_question', { question: '   ' });
      check(t.tv.pub.subPhase === 'investigation', 'blank question refused');
      await det.act('ask_question', { question: `Pergunta ${i}?` });
      await t.tv.until('answer phase', () => t.tv.pub.subPhase === 'answer');
      await others[(i + 1) % others.length].act('answer_question', { answer: 'yes' });
      check(t.tv.pub.subPhase === 'answer', 'only the suspect answers');
      await s.act('answer_question', { answer: i % 2 ? 'no' : 'yes' });
      await t.tv.until('logged', () => t.tv.pub.qaLog.length === i + 1);
    }
    same(t.tv.pub.subPhase, 'accusation', 'then the accusation');
    for (const c of [t.tv, ...t.players]) {
      check(!leaks(c, 'culpritId') && !leaks(c, 'revealData'), 'culprit never public before the verdict');
      for (const l of c.log.filter((x) => x.event === 'game:private')) check(!('culpritId' in l.data.privateState), 'nor sent privately');
    }
    await det.act('accuse', { accusedId: roles.culprit.id });
    await t.tv.until('verdict', () => t.tv.pub.subPhase === 'reveal');
    check(t.tv.pub.detectiveCorrect, 'caught');
    await t.tv.until('results', () => t.tv.results, 11000);
    same([t.tv.results.phaseScores[det.id], t.tv.results.phaseScores[roles.culprit.id]], [1000, 0], 'scores');
    await next(t);
    await t.tv.until('over', () => t.tv.over);
    same(t.tv.over.players.find((p) => p.wins).id, det.id, 'detective wins');
  },

  async 'three-clues: teams, buttons and a lost phone'() {
    const t = await table('three-clues', 5);
    const odd = await t.tv.ask('host:start-game', {});
    check(!odd.ok && /par/.test(odd.error), 'odd table refused');
    t.players.push(await seat(t.code, 'P6', 5));
    await start(t, { rounds: 1, settings: { cluesTurnMs: 45_000, cluesWords: 5, cluesSkips: 1 } });
    await t.tv.until('a pair', () => t.tv.pub.subPhase === 'prepare', 12000);
    const by = (part) => t.players.find((p) => p.priv?.part === part);
    await t.tv.until('parts', () => by('giver') && by('chair'));
    const giver = by('giver'), chair = by('chair');
    same([giver.id, chair.id], [t.tv.pub.giverId, t.tv.pub.guesserId], 'parts match the TV');
    check(giver.priv.team === chair.priv.team, 'same team');
    for (const c of [t.tv, ...t.players]) check(!leaks(c, 'word'), 'no word before the start');
    await chair.act('begin'); same(t.tv.pub.subPhase, 'prepare', 'only the giver starts');
    await giver.act('begin'); await t.tv.until('a word', () => t.tv.pub.word);
    const go = async (type, who = giver) => { const n = t.tv.pub.wordNo; await who.act(type, { wordNo: n }); await t.tv.until(type, () => t.tv.pub.wordNo !== n || t.tv.pub.subPhase === 'turn_over'); };
    const stale = t.tv.pub.wordNo;
    await go('correct'); await giver.act('correct', { wordNo: stale });
    await go('skip'); await go('undo'); await go('skip');
    await giver.act('skip', { wordNo: t.tv.pub.wordNo });
    for (const p of t.players) if (p !== giver) await p.act('correct', { wordNo: t.tv.pub.wordNo });
    await sleep(300);
    same([t.tv.pub.right, t.tv.pub.skipsLeft, t.tv.pub.log.length], [1, 0, 2], 'one right, one skip, no more');
    // The giver's phone dies: a team mate presses the buttons until it is back
    giver.drop();
    await t.tv.until('a stand-in', () => t.tv.pub.judgeId !== giver.id, 12000);
    const judge = t.players.find((p) => p.id === t.tv.pub.judgeId);
    check(judge !== chair && judge.priv.team === giver.priv.team, 'a mate, not the one in the chair');
    await go('correct', judge);
    const back = new Client('giver again');
    check((await back.ask('room:reconnect', { code: t.code, playerId: giver.id, secret: giver.secret })).ok, 'giver returns');
    await back.until('the buttons', () => back.pub?.judgeId === giver.id);
    for (let k = 0; k < 3; k++) await go('correct', back);
    await t.tv.until('results', () => t.tv.results, 12000);
    const { bonus, log, turnPoints } = t.tv.results.publicState;
    check(bonus > 0 && bonus % 20 === 0, 'paid for the seconds left');
    same(turnPoints, log.reduce((sum, w) => sum + w.points, bonus), 'points add up');
    for (const p of t.players) same(t.tv.results.phaseScores[p.id], p.priv.team === giver.priv.team ? turnPoints : 0, `${p.label} team score`);
    await next(t);
    await t.tv.until('the other team', () => t.tv.pub.turn === 1 && t.tv.pub.turnTeam !== giver.priv.team);
  },

  async 'three-clues: everybody for themselves'() {
    const t = await table('three-clues', 4);
    await start(t, { rounds: 2, settings: { cluesMode: 'individual', cluesWords: 5 } });
    const total = Object.fromEntries(t.players.map((p) => [p.id, 0]));
    for (let turn = 0; turn < 4; turn++) {
      await t.tv.until(`turn ${turn}`, () => t.tv.pub.subPhase === 'prepare' && t.tv.pub.turn === turn, 12000);
      const { giverId, guesserId } = t.tv.pub, giver = t.players.find((p) => p.id === giverId);
      await giver.act('begin'); await t.tv.until('a word', () => t.tv.pub.word);
      await sleep(turn * 400);
      for (let k = 0; k < 5; k++) { const n = t.tv.pub.wordNo; await giver.act('correct', { wordNo: n }); await t.tv.until('next', () => t.tv.pub.wordNo !== n || t.tv.pub.subPhase === 'turn_over'); }
      await t.tv.until('results', () => t.tv.results, 12000);
      const got = t.tv.results.phaseScores;
      check(got[giverId] > 0 && got[giverId] === got[guesserId], 'both earn the same');
      for (const id of Object.keys(total)) { check(id === giverId || id === guesserId || got[id] === 0, 'nobody else does'); total[id] += got[id]; }
      await next(t);
    }
    await t.tv.until('over', () => t.tv.over);
    for (const p of t.tv.over.players) same(p.score, total[p.id], `${p.name} total`);
    same(t.tv.over.publicState.scores, total, 'the TV ranking agrees');
    const best = Math.max(...Object.values(total));
    for (const p of t.tv.over.players) same(p.wins, p.score === best ? 1 : 0, 'trophies');
  },

  async 'napkin-draw: live drawing, secret word and lost packets'() {
    const t = await table('napkin-draw', 2);
    check(!(await t.tv.ask('host:start-game', {})).ok, 'two are too few');
    for (const [i, n] of ['P3', 'P4'].entries()) t.players.push(await seat(t.code, n, i + 2));
    await start(t, { rounds: 1, settings: { napkinDrawTurnMs: 60_000, napkinDrawCategory: 'animals' } });
    await t.tv.until('somebody to draw', () => t.players.some((p) => p.priv?.words));
    const drawer = t.players.find((p) => p.priv?.words), others = t.players.filter((p) => p !== drawer);
    same([drawer.id, drawer.priv.words.length], [t.tv.pub.drawerId, 3], 'the drawer chooses among three');
    const word = drawer.priv.words[1].text;
    const line = (n) => ({ t: 'line', c: n, w: 7, p: [n, n, n + 20, n + 9] });
    const draw = (who, from, ops, turn = 0) => who.ask('game:draw', { turn, from, ops });
    same((await draw(drawer, 0, [line(1)])).ok, false, 'no drawing before the word');
    await others[0].act('choose', { index: 0 }); await drawer.act('choose', { index: 1 });
    await t.tv.until('the clock', () => t.tv.pub.subPhase === 'drawing');
    const paper = (c) => c.log.filter((l) => l.event === 'game:draw').reduce((ops, l) => (l.data.from === 0 ? l.data.ops : [...ops.slice(0, l.data.from), ...l.data.ops]), []);
    same(await draw(drawer, 0, [line(1), line(2)]), { ok: true, count: 2 }, 'accepted');
    same(await draw(drawer, 5, [line(3)]), { ok: false, count: 2 }, 'a gap is noticed');
    same(await draw(drawer, 1, [line(2), line(3)]), { ok: true, count: 3 }, 'a repeated piece counts once');
    same((await draw(others[0], 3, [line(4)])).ok, false, 'only the drawer draws');
    same((await draw(drawer, 3, [{ t: 'line', c: 99, w: 7, p: [1, 1] }])).ok, false, 'junk refused');
    for (const junk of [null, 5, { turn: 0 }]) check(!(await drawer.ask('game:draw', junk)).ok, 'junk payload refused');
    await t.tv.until('the lines', () => paper(t.tv).length === 3);
    same(paper(t.tv), [line(1), line(2), line(3)], 'the TV has the drawing');
    for (const p of t.players) check(!p.saw('game:draw'), `${p.label} is not sent the lines`);
    // TV and drawer come back in the middle
    t.tv.drop(); const tv2 = new Client('tv again'); await tv2.ask('room:reconnect', { code: t.code, playerId: t.tv.id, secret: t.tv.secret });
    await tv2.until('the drawing', () => paper(tv2).length === 3); t.tv = tv2;
    drawer.drop(); const again = new Client('drawer again'); await again.ask('room:reconnect', { code: t.code, playerId: drawer.id, secret: drawer.secret });
    await again.until('the drawing', () => paper(again).length === 3 && again.priv?.word === word);
    for (const c of [tv2, again]) { const order = c.log.map((l) => l.event); check(order.indexOf('game:draw') < order.indexOf('game:state'), `${c.label}: the drawing comes before the paper`); }
    same((await draw(again, 3, [{ t: 'undo' }])).count, 4, 'and goes on');
    await tv2.until('undo', () => paper(tv2).length === 4);
    // Guesses
    await others[0].act('guess', { text: 'xícara voadora' }); await tv2.until('a miss', () => tv2.pub.wrong.length === 1);
    await again.act('guess', { text: word }); same(tv2.pub.hits.length, 0, 'the drawer cannot guess');
    for (const p of others) { await p.act('guess', { text: ` ${word.toUpperCase()}! ` }); await p.until('a hit', () => p.pub.hits.some((h) => h.id === p.id)); }
    for (const c of [t.tv, ...others]) {
      const early = c.log.slice(0, c.log.findIndex((l) => l.data?.publicState?.subPhase === 'end' || l.data?.privateState?.word));
      check(!JSON.stringify(early).includes(`"${word}"`), `${c.label} was not told the word`);
    }
    await tv2.until('results', () => tv2.results);
    same(others.map((p) => tv2.results.phaseScores[p.id]), [300, 250, 220], 'by order');
    check(tv2.results.phaseScores[drawer.id] >= 280, 'the drawer earns for all of them');
    same(tv2.results.publicState.word, word, 'now the TV tells');
    // The rest of the game, quickly, until the gallery
    const table4 = [again, ...others];
    for (let turn = 1; turn < 4; turn++) {
      await next(t); await tv2.until(`turn ${turn}`, () => tv2.pub.turn === turn && tv2.pub.subPhase === 'choosing');
      const d = table4.find((p) => p.id === tv2.pub.drawerId);
      await d.act('choose', { index: 0 }); await d.until('word', () => d.priv?.word);
      if (turn === 1) await draw(d, 0, [line(7)], 1);
      for (const p of table4) if (p !== d) await p.act('guess', { text: d.priv.word });
      await tv2.until('results', () => tv2.results?.publicState.turn === turn);
    }
    await next(t); await tv2.until('over', () => tv2.over);
    const gallery = (c) => c.log.find((l) => l.event === 'game:gallery')?.data.items;
    same(gallery(tv2).map((g) => [g.word === word, g.hits, g.strokes.length]), [[true, 3, 2], [false, 3, 1]], 'the drawings of the night');
    for (const p of table4) check(!gallery(p), 'only for the TV');
    const tv3 = new Client('tv at the end'); await tv3.ask('room:reconnect', { code: t.code, playerId: t.tv.id, secret: t.tv.secret });
    await tv3.until('the gallery again', () => gallery(tv3)?.length === 2);
  },

  async 'napkin-draw: in teams'() {
    const t = await table('napkin-draw', 3), settings = { napkinDrawMode: 'group', napkinDrawTurnMs: 60_000 };
    const few = await t.tv.ask('host:start-game', { settings }); check(!few.ok && /4/.test(few.error), 'three are too few for teams');
    for (const [i, n] of ['P4', 'P5'].entries()) t.players.push(await seat(t.code, n, i + 3));
    await start(t, { settings });
    same([t.tv.pub.subPhase, t.tv.pub.totalTurns], ['teams', 6], 'both teams draw three times');
    const total = [0, 0];
    for (let turn = 0; turn < 2; turn++) {
      await t.tv.until(`turn ${turn}`, () => t.tv.pub.turn === turn && t.tv.pub.subPhase === 'choosing', 10000);
      const d = t.players.find((p) => p.id === t.tv.pub.drawerId); await d.act('choose', { index: 2 }); await d.until('word', () => d.priv?.word);
      for (const p of t.players) if (p !== d) await p.act('guess', { text: d.priv.word });
      await t.tv.until('results', () => t.tv.results?.publicState.turn === turn);
      const { teams, teamPoints, hits, counted, turnTeam, drawerPoints } = t.tv.results.publicState;
      for (const k of [0, 1]) {
        const best = hits.filter((h) => teams[k].ids.includes(h.id)).slice(0, counted).reduce((sum, h) => sum + h.points, 0) + (turnTeam === k ? drawerPoints : 0);
        same(teamPoints[k], best, 'the best guesses count'); total[k] += best; same(teams[k].score, total[k], 'running total');
        for (const id of teams[k].ids) same(t.tv.results.phaseScores[id], best, 'everybody in the team');
      }
      await next(t);
    }
  },

  async 'hot-or-cold: the target stays secret until everybody has guessed'() {
    const t = await table('hot-or-cold', 2);
    check(!(await t.tv.ask('host:start-game', {})).ok, 'two are too few'); t.players.push(await seat(t.code, 'P3', 2));
    await start(t, { rounds: 1, settings: { hotOrColdGuessMs: 20_000 } });
    const total = {};
    for (let turn = 0; turn < 3; turn++) {
      await t.tv.until(`turn ${turn}`, () => t.tv.pub.turn === turn && t.tv.pub.subPhase === 'clue');
      const giver = t.players.find((p) => p.id === t.tv.pub.giverId); let [a, b] = t.players.filter((p) => p !== giver);
      await giver.until('the point', () => giver.priv?.target != null); const { target } = giver.priv;
      if (turn === 0) {
        const was = t.tv.pub.cold + t.tv.pub.hot; await giver.act('swap'); await t.tv.until('another pair', () => t.tv.pub.cold + t.tv.pub.hot !== was);
        await giver.until('one swap only', () => giver.priv.canSwap === false); check(giver.priv.target != null, 'still knows the target');
        await giver.act('clue', { text: `uns ${target}` }); await a.act('clue', { text: 'eu, eu!' }); same(t.tv.pub.subPhase, 'clue', 'no numbers, no strangers');
      }
      const point = giver.priv.target;
      await giver.act('clue', { text: ' sorvete  de ontem ' }); await t.tv.until('the clue', () => t.tv.pub.clue === 'sorvete de ontem');
      await a.act('guess', { value: point, done: false }); await giver.act('guess', { value: point, done: true });
      if (turn === 1) {
        const { id, secret } = a; a.drop(); await sleep(150); const back = new Client('a again'); await back.ask('room:reconnect', { code: t.code, playerId: id, secret });
        await back.until('own guess', () => back.priv?.myGuess === point); await back.until('the table', () => back.pub);
        const first = (event) => back.log.findIndex((l) => l.event === event); check(first('game:private') < first('game:state'), 'own guess comes before the screen that shows it'); check(back.pub.target === null && back.priv.target === null, 'still a secret'); t.players[t.players.indexOf(a)] = back; a = back;
      }
      same([t.tv.pub.subPhase, t.tv.pub.guesses], ['guess', null], 'guesses are nobody else\'s business');
      await a.act('guess', { value: point, done: true }); await b.act('guess', { value: point > 50 ? 0 : 100, done: true });
      await t.tv.until('the reveal', () => t.tv.pub.subPhase === 'reveal'); same(t.tv.pub.target, point, 'now everybody knows');
      for (const c of [t.tv, a, b]) for (const l of c.log) {
        if (l.event === 'game:private') check((l.data.privateState ?? l.data.state ?? l.data).target == null || c.log.some((x) => x.data?.publicState?.giverId === c.id), `${c.label} was told the target`);
        if (l.event === 'game:state' && l.data.publicState.subPhase !== 'reveal') check(l.data.publicState.target === null && l.data.publicState.guesses === null, 'public before time');
      }
      await t.tv.until('results', () => t.tv.results?.publicState.turn === turn, 12_000);
      same([a, b, giver].map((p) => t.tv.results.phaseScores[p.id]), [300, 0, 150], 'points'); for (const [id, n] of Object.entries(t.tv.results.phaseScores)) total[id] = (total[id] ?? 0) + n;
      await next(t);
    }
    await t.tv.until('over', () => t.tv.over);
    for (const p of t.tv.over.players) same(p.score, total[p.id], 'the total adds up');
    check(t.tv.over.awards.every((x) => x.title && x.detail && x.ids.length) && t.tv.over.awards.some((x) => x.title === 'Na Mosca'), 'awards'); check(!('record' in t.tv.over), 'no record here');
  },

  async 'hot-or-cold: in teams'() {
    const t = await table('hot-or-cold', 3), settings = { hotOrColdMode: 'group' };
    const few = await t.tv.ask('host:start-game', { settings }); check(!few.ok && /4/.test(few.error), 'three are too few for teams');
    for (const [i, n] of ['P4', 'P5'].entries()) t.players.push(await seat(t.code, n, i + 3));
    await start(t, { settings }); same([t.tv.pub.subPhase, t.tv.pub.totalTurns], ['teams', 6], 'three clues each side');
    await t.tv.until('clue time', () => t.tv.pub.subPhase === 'clue', 10_000);
    const giver = t.players.find((p) => p.id === t.tv.pub.giverId); await giver.until('point', () => giver.priv?.target != null); const { target } = giver.priv;
    await giver.act('clue', { text: 'morno' }); const side = (id) => (t.tv.pub.teams[0].ids.includes(id) ? 0 : 1);
    for (const p of t.players) if (p !== giver) await p.act('guess', { value: side(p.id) === 0 ? target : target > 50 ? 0 : 100, done: true });
    await t.tv.until('results', () => t.tv.results, 12_000); const { teams, teamPoints } = t.tv.results.publicState;
    same([teamPoints, teams.map((x) => x.score)], [[300, 0], [300, 0]], 'the average of each side'); for (const p of t.players) same(t.tv.results.phaseScores[p.id], side(p.id) ? 0 : 300, 'everybody in the team');
  },

  async 'stop: a whole match, with an accusation'() {
    const t = await table('stop', 4), settings = { stopAnswerMs: 20_000 }, total = {}; let [a, b, c, d] = t.players.map((p) => follow(t, p));
    await start(t, { rounds: 6, settings }); same([t.tv.pub.totalRounds, t.tv.pub.present], [6, 4], 'as chosen');
    const themes = new Set(), letters = new Set(), secrets = [];
    const writing = async (round) => { await t.tv.until(`round ${round}`, () => t.tv.pub.round === round && t.tv.pub.subPhase === 'writing'); themes.add(t.tv.pub.theme); letters.add(t.tv.pub.letter); return t.tv.pub.letter; };
    const write = (p, text, done = true) => { if (text) secrets.push({ who: p.id, text, at: t.tv.pub.round }); return p.act('answer', { text, done }); };
    const all = async (round, texts) => { const L = await writing(round); for (const [i, x] of texts.entries()) await write(t.players[i], x && L + x); await t.tv.until('the answers', () => t.tv.pub.subPhase === 'review', 3000); return L; };
    const mine = (p) => t.tv.pub.cards.find((x) => x.ids.includes(p.id));
    const close = async (round) => { for (const p of t.players) await p.act('next'); await end(round); };
    const end = async (round) => { await t.tv.until(`results ${round}`, () => t.tv.results?.publicState.round === round, 6000); for (const p of t.players) total[p.id] = (total[p.id] ?? 0) + t.tv.results.phaseScores[p.id]; await next(t); };

    // 1. The same thing written in another way is worth half; a blank is worth nothing
    let L = await writing(1); await d.act('answer', { text: `${L === 'Z' ? 'A' : 'Z'}osé`, done: true }); same(t.tv.pub.doneIds, [], 'another letter is refused');
    await write(a, `${L}osé`); await write(b, `  ${L.toLowerCase()}oze `); await c.act('answer', { text: `${L}ibira`, done: false }); same(t.tv.pub.doneIds, [a.id, b.id], 'still typing');
    await write(c, `${L}ibirapitanga`); await write(d, ''); await t.tv.until('the answers', () => t.tv.pub.subPhase === 'review');
    same(t.tv.pub.cards.map((x) => [x.ids, x.points]), [[[a.id, b.id], 5], [[c.id], 10]], 'grouped'); same(t.tv.pub.blankIds, [d.id], 'blank'); check(t.tv.pub.ideas.length === 3, 'ideas for who had none');
    await a.act('next'); same(t.tv.pub.doneIds, [a.id], 'one is happy'); await close(1); same(total, { [a.id]: 5, [b.id]: 5, [c.id]: 10, [d.id]: 0 }, 'points');

    // 2. TROLLOU: one accuses, the table votes one by one
    await all(2, ['osé', 'ibirapitanga', 'xpto', 'undufado']);
    await a.act('accuse'); await t.tv.until('silence', () => t.tv.pub.subPhase === 'accusing'); await b.act('accuse'); await b.act('pick', { card: mine(b).id }); same([t.tv.pub.trial.byId, t.tv.pub.trial.picked], [a.id, []], 'only one accuses');
    await a.act('charge'); same(t.tv.pub.subPhase, 'accusing', 'nobody chosen yet');
    await a.act('pick', { card: mine(b).id }); await a.act('pick', { card: mine(c).id }); await a.act('pick', { card: mine(b).id }); await a.act('pick', { card: mine(d).id }); await a.act('charge');
    await t.tv.until('the vote', () => t.tv.pub.subPhase === 'voting'); same([t.tv.pub.trial.picked, t.tv.pub.trial.need], [[mine(c).id, mine(d).id], 3], 'half plus one');
    for (const [p, guilty] of [[a, true], [b, true], [c, false]]) await p.act('vote', { guilty }); await t.tv.until('three votes', () => t.tv.pub.trial.votedIds.length === 3); check(!JSON.stringify(t.tv.pub.trial).includes('guilty') && t.tv.pub.trial.result === null, 'who voted what is a secret');
    await a.until('own vote', () => a.priv.vote === true); await d.act('vote', { guilty: true }); await t.tv.until('the verdict', () => t.tv.pub.subPhase === 'verdict'); same([t.tv.pub.trial.result, mine(c).guilty, mine(c).points], [{ yes: 3, no: 1 }, true, 0], 'condemned');
    await t.tv.until('the second one', () => t.tv.pub.subPhase === 'voting' && t.tv.pub.trial.at === 1, 7000); for (const [p, guilty] of [[a, true], [b, true], [c, false], [d, false]]) await p.act('vote', { guilty });
    await t.tv.until('the verdict', () => t.tv.pub.subPhase === 'verdict'); same([mine(d).guilty, mine(d).points], [false, 10], 'exactly half is not enough');
    await end(2); same(total, { [a.id]: 15, [b.id]: 15, [c.id]: 10, [d.id]: 10 }, 'the troll scores nothing');

    // 3. A false alarm: the same person cannot do it again, another one can
    await all(3, ['osé', 'ibirapitanga', 'xpto', 'undufado']); await b.act('next'); await a.act('accuse'); await t.tv.until('silence', () => t.tv.pub.subPhase === 'accusing'); await a.act('withdraw');
    await t.tv.until('the answers again', () => t.tv.pub.subPhase === 'review'); same(t.tv.pub.doneIds, [b.id], 'whoever was ready still is'); await a.until('no more', () => a.priv.canAccuse === false); await a.act('accuse'); same(t.tv.pub.subPhase, 'review', 'once a round');
    await c.act('accuse'); await t.tv.until('another accuser', () => t.tv.pub.trial?.byId === c.id); await c.act('withdraw'); await t.tv.until('review', () => t.tv.pub.subPhase === 'review'); await close(3);

    // 4. The phone dies while typing, and comes back with everything
    L = await writing(4); await write(b, `${L}osé`, false); await sleep(100); b.drop(); await t.tv.until('one less', () => t.tv.pub.present === 3 || t.tv.room?.players.find((p) => p.id === b.id)?.isConnected === false);
    const back = new Client('P2 again'); check((await back.ask('room:reconnect', { code: t.code, playerId: b.id, secret: b.secret })).ok, 'back'); await back.until('what was typed', () => back.priv?.answer === `${L}osé` && back.pub); check(back.pub.cards === null, 'nothing of the others');
    back.id = b.id; t.players[1] = b = follow(t, back); for (const [i, p] of t.players.entries()) await write(p, L + ['undufado', 'osé', 'xpto', 'ibirapitanga'][i]); await t.tv.until('the answers', () => t.tv.pub.subPhase === 'review'); await close(4);
    for (const round of [5, 6]) { await all(round, ['osé', 'ibirapitanga', '', '']); await close(round); }

    await t.tv.until('over', () => t.tv.over); for (const p of t.tv.over.players) same(p.score, total[p.id], 'the total adds up'); same([themes.size, letters.size], [6, 6], 'no theme and no letter repeats');
    same(t.tv.over.awards.map((x) => [x.title, x.ids]), [['Fora da Caixa', [a.id, b.id]], ['Troll da Noite', [c.id]], ['Dedo-Duro', [a.id]]], 'awards');
    // Nobody was told the letter or an answer before time
    for (const x of [t.tv, ...t.players]) for (const l of x.log) if (l.event === 'game:state' || l.event === 'game:private') {
      const p = l.data.publicState, early = p && (p.subPhase === 'spin' || p.subPhase === 'writing'); if (p?.subPhase === 'spin') check(p.letter === null, 'the letter came too soon'); if (early) check(p.cards === null && !p.ideas.length && !p.blankIds.length, 'answers came too soon');
      if (early || l.event === 'game:private') for (const { who, text } of secrets) if (who !== x.id && !secrets.some((s) => s.who === x.id && s.text === text)) check(!JSON.stringify(l.data).includes(`"${text}"`), `${x.label} was told ${text}`);
    }
  },

  async 'stop: two people, the clock and an accuser who vanishes'() {
    const t = await table('stop', 1); check(!(await t.tv.ask('host:start-game', {})).ok, 'one is too few'); t.players.push(await seat(t.code, 'P2', 1)); const [a, b] = t.players.map((p) => follow(t, p));
    await start(t, { rounds: 6, settings: { stopAnswerMs: 20_000 } }); await t.tv.until('writing', () => t.tv.pub.subPhase === 'writing'); const L = t.tv.pub.letter, began = Date.now(); same(t.tv.pub.totalTimeMs, 20_000, 'as chosen');
    await a.act('answer', { text: `${L}osé`, done: true }); await b.act('answer', { text: `${L}ibirapitanga`, done: false });
    await t.tv.until('time is up', () => t.tv.pub.subPhase === 'review', 24_000); check(Date.now() - began > 19_000, 'not before'); same(t.tv.pub.cards.map((x) => x.ids).sort(), [[a.id], [b.id]].sort(), 'what was being typed counts');
    await a.act('accuse'); await a.act('pick', { card: t.tv.pub.cards.find((x) => x.ids[0] === b.id).id }); await a.act('charge'); await t.tv.until('the vote', () => t.tv.pub.subPhase === 'voting'); same(t.tv.pub.trial.need, 2, 'both have to agree');
    await a.act('vote', { guilty: true }); await b.act('vote', { guilty: false }); await t.tv.until('results', () => t.tv.results, 8000); same(t.tv.results.phaseScores, { [a.id]: 10, [b.id]: 10 }, 'the word of one is not enough'); await next(t);
    await t.tv.until('writing', () => t.tv.pub.round === 2 && t.tv.pub.subPhase === 'writing'); for (const [p, x] of [[a, 'osé'], [b, 'ibirapitanga']]) await p.act('answer', { text: t.tv.pub.letter + x, done: true });
    await t.tv.until('the answers', () => t.tv.pub.subPhase === 'review'); await b.act('next'); await a.act('accuse'); await t.tv.until('silence', () => t.tv.pub.subPhase === 'accusing'); a.drop();
    await t.tv.until('nobody waits for ever', () => t.tv.results?.publicState.round === 2, 12_000); same(t.tv.results.phaseScores, { [a.id]: 10, [b.id]: 10 }, 'nobody was accused');
  },

  async 'last-call: last one standing, and the pest'() {
    const t = await table('last-call', 4); await start(t, { rounds: 1, settings: { lastCallLives: 2 } });
    const [good, , victim, pest] = t.players, seen = new Set(); let thrown = 0, best = 0;
    for (let no = 1; !t.tv.results; no++) {
      await t.tv.until(`order ${no}`, () => t.tv.pub.no === no && t.tv.pub.subPhase === 'order', 9000);
      check(t.tv.pub.challenge === null, 'the task is a surprise'); check(!seen.has(t.tv.pub.kind), 'no task repeats so soon'); seen.add(t.tv.pub.kind);
      const lives = { ...t.tv.pub.lives }, playing = t.players.filter((p) => lives[p.id] > 0);
      if (thrown) check(!pest.priv.canThrow, 'one napkin a round');
      else if (!lives[pest.id]) {
        await pest.until('a napkin', () => pest.priv.canThrow); await good.act('throw', { targetId: victim.id }); await pest.act('throw', { targetId: pest.id }); await pest.act('throw', { targetId: victim.id });
        await pest.until('aim', () => pest.priv.aim === victim.id); same(t.tv.pub.thrown, [], 'nobody is warned'); thrown = no;
      }
      await t.tv.until('the task', () => t.tv.pub.subPhase === 'live'); const c = t.tv.pub.challenge;
      if (thrown === no) { same(t.tv.pub.thrown, [{ from: pest.id, to: victim.id }], 'one napkin in the air'); await victim.until('the napkin', () => victim.priv.napkinFrom === pest.label); same(good.priv.napkinFrom, null, 'only in one face'); }
      // First only the pest fails, then only the victim, then everybody but one
      const failing = !thrown ? [pest] : thrown === no ? [victim] : playing.filter((p) => p !== good);
      await sleep(60); for (const p of playing) await p.act('done', { no, ms: p === good ? 20 : 60, value: failing.includes(p) ? (c.kind === 'hands_off' ? true : null) : solve(c) });
      await t.tv.until('the verdict', () => t.tv.pub.verdict); const v = t.tv.pub.verdict; if (v.best?.id === good.id) best++;
      same(v.losers.slice().sort(), failing.map((p) => p.id).sort(), 'whoever fails pays'); same(v.back, thrown === no ? [pest.id] : [], 'the pest comes back');
      for (const p of t.players) same(t.tv.pub.lives[p.id], thrown === no && p === pest ? 1 : lives[p.id] - (failing.includes(p) ? 1 : 0), `beers of ${p.label}`);
      await t.tv.until('what is next', () => t.tv.results || t.tv.pub.no > no || t.tv.pub.subPhase === 'end', 9000);
      if (t.tv.pub.subPhase === 'end') await t.tv.until('results', () => t.tv.results, 9000);
    }
    check(thrown, 'the napkin flew'); same(t.tv.results.publicState.champions, [good.id], 'champion');
    await next(t); await t.tv.until('over', () => t.tv.over); same(t.tv.over.players[0].id, good.id, 'winner');
    const award = (title) => t.tv.over.awards.find((a) => a.title === title)?.ids; same([best ? award('Dedo de Ouro') : [good.id], award('Chato Profissional')], [[good.id], [pest.id]], 'little trophies');
  },

  async 'last-call: two barrels'() {
    const t = await table('last-call', 4); await start(t, { rounds: 1, settings: { lastCallMode: 'group', lastCallLives: 2 } }); same([t.tv.pub.subPhase, t.tv.pub.pools], ['teams', [4, 4]], 'two beers each');
    for (let no = 1; no <= 2; no++) {
      await t.tv.until(`task ${no}`, () => t.tv.pub.no === no && t.tv.pub.subPhase === 'live', 14_000); const c = t.tv.pub.challenge, [a] = t.tv.pub.teams;
      for (const p of t.players) await p.act('done', { no, ms: 10, value: a.ids.includes(p.id) ? solve(c) : c.kind === 'hands_off' ? true : null });
      await t.tv.until('verdict', () => t.tv.pub.subPhase === 'verdict'); same(t.tv.pub.pools, [4, 4 - 2 * no], 'the barrel empties');
    }
    await t.tv.until('results', () => t.tv.results, 12_000); same([t.tv.results.publicState.wonBy, Object.values(t.tv.results.phaseScores).sort()], [0, [0, 0, 100, 100]], 'the round is theirs');
  },

  async 'order-up: shouting, serving and the record'() {
    const t = await table('order-up', 3), settings = { orderUpPace: 'calm' }; await start(t, { settings });
    for (const p of t.players) await p.until('buttons', () => p.priv?.buttons.length === 4); same(new Set(t.players.flatMap((p) => p.priv.buttons)).size, 12, 'every button is somebody\'s alone');
    const serve = async () => { const h = t.players.find((p) => p.priv?.order); if (!h) return sleep(60); const { item, id } = h.priv.order, o = t.players.find((p) => p.priv.buttons.includes(item)); await o.act('press', { item }); await h.until('the next', () => h.priv.order?.id !== id); };
    await t.tv.until('open', () => t.tv.pub.subPhase === 'live', 9000);
    while (t.tv.pub.bars[0].served < 6) await serve(); same(t.tv.pub.bars[0].score, 60, 'ten each in the first shift'); check(t.tv.pub.feed.at(-1).item, 'the TV tells what was served');
    for (const c of [t.tv, ...t.players]) for (const l of c.log) if (l.event === 'game:state') for (const o of l.data.publicState.bars[0].orders) check(!('item' in o), 'the order is not public');
    // Phone drops with an order in hand: nobody pays, and it gets its buttons back
    const [gone] = t.players, had = gone.priv.buttons, left = t.tv.pub.bars[0].patience; gone.drop(); await sleep(400); same([t.tv.pub.bars[0].patience, t.tv.pub.bars[0].orders.some((o) => o.holderId === gone.id)], [left, false], 'nobody pays');
    const back = new Client('back'); await back.ask('room:reconnect', { code: t.code, playerId: gone.id, secret: gone.secret }); await back.until('buttons', () => back.priv?.buttons.length); same(back.priv.buttons, had, 'same buttons'); t.players[0] = back;
    const ruin = async () => { while (!t.tv.results) { for (const p of t.players) { const wanted = t.players.map((x) => x.priv?.order?.item), item = p.priv?.buttons.find((i) => !wanted.includes(i)); if (item !== undefined && !p.priv.frozenMs) await p.act('press', { item }); } await sleep(120); } };
    await ruin(); same([t.tv.results.publicState.closed, t.tv.results.publicState.subPhase], [true, 'end'], 'out of patience'); await next(t); await t.tv.until('over', () => t.tv.over);
    const first = t.tv.over.record; check(first.value >= 60 && first.previous === null, 'first record'); for (const p of t.tv.over.players) same(p.score, first.value, 'together');
    // A worse night leaves the record alone
    check((await t.tv.ask('host:select-game', { gameId: 'order-up' })).ok, 'again'); await t.tv.until('lobby', () => t.tv.room.phase === 'library'); same(t.tv.room.records, { 'order-up': first.value }, 'on the wall');
    await start(t, { settings }); await t.tv.until('open', () => t.tv.pub.subPhase === 'live', 9000); await ruin(); await next(t); await t.tv.until('over', () => t.tv.over);
    check(t.tv.over.record.previous === first.value && t.tv.over.record.value < first.value, 'not beaten'); same(t.tv.room.records['order-up'], first.value, 'still on the wall');
  },

  async 'order-up: two bars'() {
    const t = await table('order-up', 3), settings = { orderUpMode: 'rivals' }; const few = await t.tv.ask('host:start-game', { settings }); check(!few.ok && /4/.test(few.error), 'three are too few');
    t.players.push(await seat(t.code, 'P4', 3)); await start(t, { settings }); same([t.tv.pub.subPhase, t.tv.pub.bars.map((b) => b.ids.length)], ['teams', [2, 2]], 'two crews');
    await t.tv.until('open', () => t.tv.pub.subPhase === 'live', 16_000); const crew = (k) => t.players.filter((p) => t.tv.pub.bars[k].ids.includes(p.id));
    while (!t.tv.pub.bars[0].closedMs) for (const p of crew(0)) { const wanted = crew(0).map((x) => x.priv?.order?.item), item = p.priv?.buttons.find((i) => !wanted.includes(i)); if (item !== undefined && !p.priv.frozenMs) await p.act('press', { item }); await sleep(100); }
    const h = crew(1).find((p) => p.priv.order); if (h) await crew(1).find((p) => p.priv.buttons.includes(h.priv.order.item)).act('press', { item: h.priv.order.item });
    same([t.tv.pub.subPhase, t.tv.pub.bars[0].orders.length], ['live', 0], 'the other bar goes on'); await t.tv.until('open again', () => !t.tv.pub.bars[0].closedMs, 11_000); check(t.tv.pub.bars[0].patience >= t.tv.pub.bars[0].maxPatience - 1, 'everybody calm again');
    check((await t.tv.ask('host:cancel-game')).ok, 'stops half way'); await t.tv.until('lobby', () => t.tv.room.phase === 'library'); same(t.tv.room.records, {}, 'no record for half a game');
  },

  async 'sleeping-village: secrets, spirits and a vote'() {
    const { t, by, all } = await village();
    const wolf = by('wolf')[0], seer = by('seer')[0], [v1] = by('villager');
    const night = async (victim, asked) => {
      await t.tv.until('night', () => t.tv.pub.subPhase === 'night', 15000);
      for (const p of all.filter((x) => t.tv.pub.aliveIds.includes(x.id))) await p.act('pick', { targetId: p === wolf ? victim.id : p === seer ? asked.id : wolf.id });
    };
    await night(v1, wolf);
    await t.tv.until('the news', () => t.tv.pub.news);
    same([t.tv.pub.news.victim.id, t.tv.pub.dead.length], [v1.id, 1], 'the wolf bites');
    // Nobody alive was ever told somebody else's role
    for (const p of all) for (const l of p.log.filter((x) => x.event === 'game:private')) {
      const s = l.data.privateState;
      check(s.alive ? s.allRoles === null && s.pack.length === 0 : p === v1, `${p.label} knows only their own role`);
    }
    for (const c of [t.tv, ...all]) check(!leaks(c, 'everyone'), 'the cast stays secret');
    await v1.until('ghost sees all', () => v1.priv.allRoles);
    const vote = async (pick) => {
      await t.tv.until('debate', () => t.tv.pub.subPhase === 'debate', 15000);
      const living = all.filter((x) => t.tv.pub.aliveIds.includes(x.id));
      for (const p of living) await p.act('ready');
      await t.tv.until('vote', () => t.tv.pub.subPhase === 'voting');
      await v1.act('vote', { targetId: seer.id });
      for (const p of living) await p.act('vote', { targetId: pick(p) });
    };
    await vote(() => null);
    await t.tv.until('nobody leaves', () => t.tv.pub.news?.cause === 'vote');
    same([t.tv.pub.news.victim, t.tv.pub.dead.length], [null, 1], 'no agreement, and the dead cannot vote');
    await night(by('villager')[1], wolf);
    await v1.until('question', () => v1.priv.spiritQuestion?.targetId === wolf.id);
    await v1.act('answer', { yes: true });
    await seer.until('reading', () => seer.priv.readings.length);
    same(seer.priv.readings[0], { targetId: wolf.id, targetName: wolf.label, yes: 1, no: 0 }, 'the dead spoke');
    for (const p of all) if (p !== seer && p !== v1) check(!(p.priv.readings ?? []).length, 'only the seer hears it');
    await vote((p) => (p === wolf ? seer.id : wolf.id));
    await t.tv.until('the village wins', () => t.tv.pub.winner, 15000);
    same(t.tv.pub.winner, 'village', 'winner');
    await t.tv.until('results', () => t.tv.results, 12000);
    for (const p of all) same(t.tv.results.phaseScores[p.id], ['wolf', 'fool'].includes(p.role) ? 0 : 1000, `${p.role} points`);
  },

  async 'powder-keg: a match in pairs, and nobody sees too much'() {
    const t = await table('powder-keg', 4); await start(t, { rounds: 1, settings: { powderKegFuseMs: 120_000 } });
    same([t.tv.pub.subPhase, t.tv.pub.mode, t.tv.pub.totalRounds, t.tv.pub.teams.map((x) => x.ids.length)], ['teams', 'pairs', 2, [2, 2]], 'two pairs, two rounds');
    const [a, b] = t.tv.pub.teams.map((x) => x.ids), held = [];
    await lit(t, 1); same([t.tv.pub.kinds.length, t.tv.pub.fuseMs], [3, 120_000], 'three modules, two minutes');
    const { hands, readers: [reader] } = await ready(t, 0); held.push(hands.id);
    await reader.act('touch', { module: 0, at: 0 }); await hands.act('touch', { module: 99, at: 0 }); await hands.act('touch', { module: 0, at: 'x' }); await hands.act('release', { module: 1, at: 3 }); await sleep(200); same([t.tv.pub.teams[0].errors, t.tv.pub.teams[0].done], [0, 0], 'only the hands on the barrel, only real buttons');
    await blunder(t, 1); same([t.tv.pub.teams[1].errors, t.tv.pub.teams[1].speed, t.tv.pub.news.at(-1).kind], [1, 1.3, 'error'], 'the fuse burns faster');
    const other = crew(t, 1), k = other.hands.priv.modules.findIndex((m) => m.kind !== 'valve'); await defuse(t, 1, k); await t.tv.until('one done', () => t.tv.pub.teams[1].done === 1);
    await defuse(t, 0); await t.tv.until('results', () => t.tv.results, 9000);
    same([t.tv.pub.winner, t.tv.pub.wonBy, t.tv.pub.teams.map((x) => x.gained)], [0, 'disarmed', [80, 10]], 'first to disarm'); for (const id of [...a, ...b]) same(t.tv.results.phaseScores[id], a.includes(id) ? 80 : 10, 'everybody in the pair');
    await next(t); await lit(t, 2); const second = await ready(t, 0); held.push(second.hands.id); same(new Set(held).size, 2, 'they swap places'); same(t.tv.pub.kinds.length, 4, 'one more module');
    for (let i = 0; i < 3; i++) await blunder(t, 1); await t.tv.until('boom', () => t.tv.pub.teams[1].state === 'boom'); same([t.tv.pub.winner, t.tv.pub.wonBy], [0, 'standing'], 'last one in one piece');
    await t.tv.until('results again', () => t.tv.results, 9000); await next(t); await t.tv.until('over', () => t.tv.over); same(t.tv.over.players.filter((p) => p.wins).map((p) => p.id).sort(), [...a].sort(), 'a trophy each'); check(t.tv.over.awards.some((x) => x.title === 'Pavio Curto'), 'and the clumsy one is remembered');
    for (const p of t.players) for (const { data } of p.log.filter((l) => l.event === 'game:private')) { const s = data.privateState ?? data.state ?? data; if (s?.role === 'barrel') check(!s.pages.length, 'no manual at the barrel'); if (s?.role === 'manual') check(!s.modules.length, 'no barrel with the manual'); }
    for (const c of [t.tv, ...t.players]) for (const key of ['modules', 'manual', 'pages']) check(!leaks(c, key), `${key} stay off the public state`);
  },

  async 'powder-keg: three trios, half a manual each, and somebody loses signal'() {
    const t = await table('powder-keg', 9); await start(t, { rounds: 1 }); same([t.tv.pub.mode, t.tv.pub.totalRounds, t.tv.pub.teams.map((x) => x.ids.length)], ['trios', 3, [3, 3, 3]], 'three trios'); await lit(t, 1);
    for (let k = 0; k < 3; k++) { const { hands, readers } = await ready(t, k); same([hands.priv.role, readers.map((r) => [r.priv.role, r.priv.half.part])], ['barrel', [['manual', 1], ['manual', 2]]], 'half each'); same(readers.map((r) => r.priv.half.otherId), readers.map((r) => r.id).reverse(), 'and they know who has the rest'); }
    for (let i = 0; i < 3; i++) await blunder(t, 1); await t.tv.until('boom', () => t.tv.pub.teams[1].state === 'boom'); same(t.tv.pub.subPhase, 'live', 'the other two go on');
    const { readers: [stays, leaves] } = crew(t, 0); leaves.drop(); await t.tv.until('the fuse waits', () => t.tv.pub.teams[0].waiting); const left = t.tv.pub.teams[0].leftMs; same(t.tv.pub.teams[2].waiting, false, 'only theirs');
    await stays.until('the whole manual', () => stays.priv.half === null && stays.priv.pages.length, 12_000); await t.tv.until('it burns again', () => !t.tv.pub.teams[0].waiting); check(left - t.tv.pub.teams[0].leftMs < 1500, 'no time lost'); await defuse(t, 0, 0);
    const back = new Client('back'); check((await back.ask('room:reconnect', { code: t.code, playerId: leaves.id, secret: leaves.secret })).ok, 'returns'); t.players[t.players.indexOf(leaves)] = back; await back.until('half again', () => back.priv?.half?.part === 2 && back.priv.pages.length); await stays.until('half again', () => stays.priv.half?.part === 1);
    await defuse(t, 2); await t.tv.until('results', () => t.tv.results, 9000); same([t.tv.pub.winner, t.tv.pub.teams.map((x) => x.gained)], [2, [10, 0, 80]], 'the third team wins');
  },

  async 'powder-keg: only even teams'() {
    const t = await table('powder-keg', 3), go = (powderKegTeams) => t.tv.ask('host:start-game', { settings: powderKegTeams ? { powderKegTeams } : {} }), more = async (n) => { while (t.players.length < n) t.players.push(await seat(t.code, `P${t.players.length + 1}`, t.players.length)); };
    check(!(await go()).ok, 'three are too few'); await more(4); check(!(await go('trios')).ok, 'no trios with four');
    await more(5); const five = await go(); check(!five.ok && /duplas.*4 ou 6/.test(five.error), `five: ${five.error}`); await more(7); check(!(await go()).ok && !(await go('pairs')).ok, 'seven'); await more(8); const eight = await go(); check(!eight.ok && /trios.*6 ou 9/.test(eight.error), `eight: ${eight.error}`);
    await more(9); check(!(await go('pairs')).ok, 'nine are too many for pairs'); await more(10); check(!(await go()).ok, 'ten are too many');
    for (const [mode, sizes] of [['pairs', [2, 2, 2]], ['trios', [3, 3]]]) { const six = await table('powder-keg', 6); await start(six, { settings: { powderKegTeams: mode } }); same(six.tv.pub.teams.map((x) => x.ids.length), sizes, `six in ${mode}`); }
  },

  async 'sleeping-village: the fool wins by the vote'() {
    const { t, by, all } = await village(), fool = by('fool')[0], [v1] = by('villager');
    await villageDay(t, all, v1, fool);
    await t.tv.until('the end', () => t.tv.pub.winner, 20000);
    same([t.tv.pub.winner, t.tv.pub.news.cause], ['fool', 'vote'], 'winner');
    await t.tv.until('results', () => t.tv.results, 12000);
    for (const p of all) same(t.tv.results.phaseScores[p.id], p === fool ? 1000 : 0, `${p.role} points`);
    await next(t);
    await t.tv.until('over', () => t.tv.over);
    same(t.tv.over.players.filter((p) => p.wins).map((p) => p.id), [fool.id], 'one trophy');
  },

  async 'sleeping-village: the fool killed by the wolf wins nothing'() {
    const { t, by, all } = await village(), fool = by('fool')[0], wolf = by('wolf')[0];
    await villageDay(t, all, fool, wolf, () => same([t.tv.pub.news.victim.id, t.tv.pub.winner], [fool.id, null], 'dead, and the game goes on'));
    await t.tv.until('the end', () => t.tv.pub.winner, 20000);
    same(t.tv.pub.winner, 'village', 'winner');
    await t.tv.until('results', () => t.tv.results, 12000);
    for (const p of all) same(t.tv.results.phaseScores[p.id], ['wolf', 'fool'].includes(p.role) ? 0 : 1000, `${p.role} points`);
  },

  async 'sleeping-village: five people are a wolf, a fool and three villagers'() {
    const t = await table('sleeping-village', 5); await start(t);
    for (const p of t.players) await p.until('role', () => p.priv?.myRole);
    same(t.players.map((p) => p.priv.myRole).sort(), ['fool', 'villager', 'villager', 'villager', 'wolf'], 'roles dealt');
    const { wolf, fool, villager, seer, hunter } = t.tv.pub.counts; same([wolf, fool, villager, seer, hunter], [1, 1, 3, 0, 0], 'and the TV says so');
  },
};

const picked = Object.entries(tests).filter(([n]) => n.toLowerCase().includes(FILTER));
const began = Date.now();
const failed = (await Promise.all(picked.map(async ([name, run]) => {
  try { await run(); console.log(`ok    ${name}`); return null; }
  catch (e) { console.log(`FAIL  ${name}\n      ${e.message}`); return name; }
}))).filter(Boolean);
for (const s of open) s.disconnect();
console.log(`\n${picked.length - failed.length}/${picked.length} passed in ${Math.round((Date.now() - began) / 1000)} s`);
process.exit(failed.length ? 1 : 0);
