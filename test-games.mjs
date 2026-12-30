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
      if (event === 'room:sync') { this.room = data.room; this.id = data.myPlayerId; this.sync = data; }
      if (event === 'room:phase-changed') this.room = data.room;
      if (event === 'game:countdown') { this.over = this.results = this.state = this.priv = null; }
      if (event === 'game:state') { this.state = data; this.pub = data.publicState; this.results = null; }
      if (event === 'game:private') this.priv = data.privateState ?? data.state ?? data;
      if (event === 'game:phase-results') { this.results = data; this.pub = data.publicState; }
      if (event === 'game:over') this.over = data;
    });
  }
  ask(event, ...args) {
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
const leaks = (c, key) => c.log.some((l) => l.event === 'game:state' && l.data.publicState[key] != null);

/** Six neighbours who have all seen their roles. */
async function village() {
  const t = await table('aldeia-dorme', 6);
  await start(t, { settings: { aldeiaDebateMs: 60_000 } });
  for (const p of t.players) { await p.until('role', () => p.priv?.myRole); p.role = p.priv.myRole; }
  same(t.players.map((p) => p.role).sort(), ['aldeao', 'aldeao', 'bobo', 'cacador', 'cartomante', 'lobo'], 'roles dealt');
  for (const p of t.players) await p.act('ready');
  return { t, all: t.players, by: (role) => t.players.filter((p) => p.role === role) };
}

/** What a perfect finger would send in Saideira. */
function solve(c) {
  switch (c.kind) {
    case 'encher': return c.line; case 'brinde': return 0; case 'mosca': return c.hits; case 'garrafa': return c.count; case 'intruso': return c.odd; case 'mandou': return c.who === 'caneco'; case 'quieto': return false;
    case 'conta': return c.options.indexOf(c.terms.reduce((a, b) => a + b, 0)); default: return c.spots.length;
  }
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
    check(!(await a.ask('host:select-game', { gameId: 'perfil' })).ok, 'a phone cannot pick the game');
  },

  async 'room: twenty seats, no more'() {
    const { tv, code } = await table('quiz-battle', 20);
    const x = new Client('x');
    check(!(await x.ask('room:join', { code, name: 'Late', avatarId: 'beer' })).ok, '21st refused');
    await tv.ask('host:select-game', { gameId: 'detetive' });
    check(!(await tv.ask('host:start-game', {})).ok, 'Detetive refuses 20 players');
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
    check(!(await t.tv.ask('host:select-game', { gameId: 'perfil' })).ok, 'no switching mid-game');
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
    check((await a2.ask('room:reconnect', { code: t.code, playerId: a.id })).ok, 'phone returns');
    await a2.until('results for the returning phone', () => a2.results);
    await next(t);
    await a2.until('next question', () => a2.state);
    t.tv.drop();
    await b.until('TV-down notice', () => b.log.some((l) => l.event === 'room:host-status' && !l.data.connected));
    const tv2 = new Client('tv2');
    check((await tv2.ask('room:reconnect', { code: t.code, playerId: t.tv.id })).ok, 'TV returns');
    await tv2.until('state for the returning TV', () => tv2.state);
    await b.ask('room:leave');
    await tv2.until('leave notice', () => tv2.saw('room:player-left'));
    check(!(await new Client('b2').ask('room:reconnect', { code: t.code, playerId: b.id })).ok, 'leaving is final');
    await tv2.ask('room:leave');
    await c.until('closed notice', () => c.saw('room:closed'));
    check(!(await new Client('z').ask('room:join', { code: t.code, name: 'Z', avatarId: 'beer' })).ok, 'closed room is gone');
  },

  async 'room: latecomers watch, then play'() {
    const t = await table('mega-senha', 1);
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

  async 'quiz: time runs out'() {
    const t = await table('quiz-battle', 2);
    await start(t, { settings: { quizTimeLimitMs: 10000 } });
    same(t.tv.pub.totalTimeMs, 10000, 'chosen time limit');
    await t.tv.until('timeout results', () => t.tv.results, 13000);
    same(Object.values(t.tv.results.phaseScores), [0, 0], 'silence scores zero');
  },

  async 'mega: solve it with only public hints'() {
    const t = await table('mega-senha', 2);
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

  async 'mega: ten misses lose without leaking'() {
    const t = await table('mega-senha', 1);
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

  async 'perfil: wrong, limited and right guesses'() {
    const t = await table('perfil', 2);
    const [a, b] = t.players;
    await start(t, { rounds: 5, settings: { perfilGuessMode: 'limited', perfilGuessLimit: 3 } });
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

  async 'perfil: next clue costs points'() {
    const t = await table('perfil', 2);
    await start(t, { settings: { perfilGuessMode: 'one_per_tip' } });
    const [a] = t.players;
    await a.act('submit_guess', { guess: 'zzz' });
    await a.until('blocked', () => a.priv?.hasGuessedThisTip);
    await t.tv.until('second clue', () => t.tv.pub.revealedClues.length === 2, 33000);
    await a.until('unblocked by the new clue', () => a.priv && !a.priv.hasGuessedThisTip, 2000);
  },

  async 'detetive: full case'() {
    const t = await table('detetive', 4);
    await start(t);
    await sleep(100);
    const roles = Object.fromEntries(t.players.map((p) => [p.priv.myRole, p]));
    same(t.players.map((p) => p.priv.myRole).sort(), ['culpado', 'detetive', 'testemunha', 'testemunha'], 'roles dealt');
    const det = roles.detetive;
    const others = t.players.filter((p) => p !== det);
    await t.tv.until('investigation', () => t.tv.pub.subPhase === 'investigacao', 13000);
    await others[0].act('pick_suspect', { suspectId: others[1].id });
    check(!t.tv.pub.currentSuspectId, 'only the detective picks');
    await det.act('pick_suspect', { suspectId: det.id });
    check(!t.tv.pub.currentSuspectId, 'no interrogating yourself');
    for (let i = 0; i < t.tv.pub.totalRounds; i++) {
      const s = others[i % others.length];
      await det.act('pick_suspect', { suspectId: s.id });
      await det.act('ask_question', { question: '   ' });
      check(t.tv.pub.subPhase === 'investigacao', 'blank question refused');
      await det.act('ask_question', { question: `Pergunta ${i}?` });
      await t.tv.until('answer phase', () => t.tv.pub.subPhase === 'resposta');
      await others[(i + 1) % others.length].act('answer_question', { answer: 'sim' });
      check(t.tv.pub.subPhase === 'resposta', 'only the suspect answers');
      await s.act('answer_question', { answer: i % 2 ? 'nao' : 'sim' });
      await t.tv.until('logged', () => t.tv.pub.qaLog.length === i + 1);
    }
    same(t.tv.pub.subPhase, 'acusacao', 'then the accusation');
    for (const c of [t.tv, ...t.players]) {
      check(!leaks(c, 'culpadoId') && !leaks(c, 'revealData'), 'culprit never public before the verdict');
      for (const l of c.log.filter((x) => x.event === 'game:private')) check(!('culpadoId' in l.data.privateState), 'nor sent privately');
    }
    await det.act('accuse', { accusedId: roles.culpado.id });
    await t.tv.until('verdict', () => t.tv.pub.subPhase === 'revelacao');
    check(t.tv.pub.detetiveCorrect, 'caught');
    await t.tv.until('results', () => t.tv.results, 11000);
    same([t.tv.results.phaseScores[det.id], t.tv.results.phaseScores[roles.culpado.id]], [1000, 0], 'scores');
    await next(t);
    await t.tv.until('over', () => t.tv.over);
    same(t.tv.over.players.find((p) => p.wins).id, det.id, 'detective wins');
  },

  async '3 pistas: teams, buttons and a lost phone'() {
    const t = await table('tres-pistas', 5);
    const odd = await t.tv.ask('host:start-game', {});
    check(!odd.ok && /par/.test(odd.error), 'odd table refused');
    t.players.push(await seat(t.code, 'P6', 5));
    await start(t, { rounds: 1, settings: { pistasTurnMs: 45_000, pistasWords: 5, pistasSkips: 1 } });
    await t.tv.until('a pair', () => t.tv.pub.subPhase === 'preparar', 12000);
    const by = (part) => t.players.find((p) => p.priv?.part === part);
    await t.tv.until('parts', () => by('mestre') && by('cadeira'));
    const giver = by('mestre'), chair = by('cadeira');
    same([giver.id, chair.id], [t.tv.pub.giverId, t.tv.pub.guesserId], 'parts match the TV');
    check(giver.priv.team === chair.priv.team, 'same team');
    for (const c of [t.tv, ...t.players]) check(!leaks(c, 'word'), 'no word before the start');
    await chair.act('begin'); same(t.tv.pub.subPhase, 'preparar', 'only the giver starts');
    await giver.act('begin'); await t.tv.until('a word', () => t.tv.pub.word);
    const go = async (type, who = giver) => { const n = t.tv.pub.wordNo; await who.act(type, { wordNo: n }); await t.tv.until(type, () => t.tv.pub.wordNo !== n || t.tv.pub.subPhase === 'fim_vez'); };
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
    check((await back.ask('room:reconnect', { code: t.code, playerId: giver.id })).ok, 'giver returns');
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

  async '3 pistas: everybody for themselves'() {
    const t = await table('tres-pistas', 4);
    await start(t, { rounds: 2, settings: { pistasMode: 'individual', pistasWords: 5 } });
    const total = Object.fromEntries(t.players.map((p) => [p.id, 0]));
    for (let turn = 0; turn < 4; turn++) {
      await t.tv.until(`turn ${turn}`, () => t.tv.pub.subPhase === 'preparar' && t.tv.pub.turn === turn, 12000);
      const { giverId, guesserId } = t.tv.pub, giver = t.players.find((p) => p.id === giverId);
      await giver.act('begin'); await t.tv.until('a word', () => t.tv.pub.word);
      await sleep(turn * 400);
      for (let k = 0; k < 5; k++) { const n = t.tv.pub.wordNo; await giver.act('correct', { wordNo: n }); await t.tv.until('next', () => t.tv.pub.wordNo !== n || t.tv.pub.subPhase === 'fim_vez'); }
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

  async 'guardanapo: live drawing, secret word and lost packets'() {
    const t = await table('guardanapo', 2);
    check(!(await t.tv.ask('host:start-game', {})).ok, 'two are too few');
    for (const [i, n] of ['P3', 'P4'].entries()) t.players.push(await seat(t.code, n, i + 2));
    await start(t, { rounds: 1, settings: { guardanapoTurnMs: 60_000, guardanapoCategory: 'animais' } });
    await t.tv.until('somebody to draw', () => t.players.some((p) => p.priv?.words));
    const drawer = t.players.find((p) => p.priv?.words), others = t.players.filter((p) => p !== drawer);
    same([drawer.id, drawer.priv.words.length], [t.tv.pub.drawerId, 3], 'the drawer chooses among three');
    const word = drawer.priv.words[1].text;
    const line = (n) => ({ t: 'line', c: n, w: 7, p: [n, n, n + 20, n + 9] });
    const draw = (who, from, ops, turn = 0) => who.ask('game:draw', { turn, from, ops });
    same((await draw(drawer, 0, [line(1)])).ok, false, 'no drawing before the word');
    await others[0].act('choose', { index: 0 }); await drawer.act('choose', { index: 1 });
    await t.tv.until('the clock', () => t.tv.pub.subPhase === 'desenho');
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
    t.tv.drop(); const tv2 = new Client('tv again'); await tv2.ask('room:reconnect', { code: t.code, playerId: t.tv.id });
    await tv2.until('the drawing', () => paper(tv2).length === 3); t.tv = tv2;
    drawer.drop(); const again = new Client('drawer again'); await again.ask('room:reconnect', { code: t.code, playerId: drawer.id });
    await again.until('the drawing', () => paper(again).length === 3 && again.priv?.word === word);
    for (const c of [tv2, again]) { const order = c.log.map((l) => l.event); check(order.indexOf('game:draw') < order.indexOf('game:state'), `${c.label}: the drawing comes before the paper`); }
    same((await draw(again, 3, [{ t: 'undo' }])).count, 4, 'and goes on');
    await tv2.until('undo', () => paper(tv2).length === 4);
    // Guesses
    await others[0].act('guess', { text: 'xícara voadora' }); await tv2.until('a miss', () => tv2.pub.wrong.length === 1);
    await again.act('guess', { text: word }); same(tv2.pub.hits.length, 0, 'the drawer cannot guess');
    for (const p of others) { await p.act('guess', { text: ` ${word.toUpperCase()}! ` }); await p.until('a hit', () => p.pub.hits.some((h) => h.id === p.id)); }
    for (const c of [t.tv, ...others]) {
      const early = c.log.slice(0, c.log.findIndex((l) => l.data?.publicState?.subPhase === 'fim' || l.data?.privateState?.word));
      check(!JSON.stringify(early).includes(`"${word}"`), `${c.label} was not told the word`);
    }
    await tv2.until('results', () => tv2.results);
    same(others.map((p) => tv2.results.phaseScores[p.id]), [300, 250, 220], 'by order');
    check(tv2.results.phaseScores[drawer.id] >= 280, 'the drawer earns for all of them');
    same(tv2.results.publicState.word, word, 'now the TV tells');
    // The rest of the game, quickly, until the gallery
    const table4 = [again, ...others];
    for (let turn = 1; turn < 4; turn++) {
      await next(t); await tv2.until(`turn ${turn}`, () => tv2.pub.turn === turn && tv2.pub.subPhase === 'escolha');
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
    const tv3 = new Client('tv at the end'); await tv3.ask('room:reconnect', { code: t.code, playerId: t.tv.id });
    await tv3.until('the gallery again', () => gallery(tv3)?.length === 2);
  },

  async 'guardanapo: in teams'() {
    const t = await table('guardanapo', 3), settings = { guardanapoMode: 'grupo', guardanapoTurnMs: 60_000 };
    const few = await t.tv.ask('host:start-game', { settings }); check(!few.ok && /4/.test(few.error), 'three are too few for teams');
    for (const [i, n] of ['P4', 'P5'].entries()) t.players.push(await seat(t.code, n, i + 3));
    await start(t, { settings });
    same([t.tv.pub.subPhase, t.tv.pub.totalTurns], ['times', 6], 'both teams draw three times');
    const total = [0, 0];
    for (let turn = 0; turn < 2; turn++) {
      await t.tv.until(`turn ${turn}`, () => t.tv.pub.turn === turn && t.tv.pub.subPhase === 'escolha', 10000);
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

  async 'ta-quente: the point stays secret until everybody has guessed'() {
    const t = await table('ta-quente', 2);
    check(!(await t.tv.ask('host:start-game', {})).ok, 'two are too few'); t.players.push(await seat(t.code, 'P3', 2));
    await start(t, { rounds: 1, settings: { quenteGuessMs: 20_000 } });
    const total = {};
    for (let turn = 0; turn < 3; turn++) {
      await t.tv.until(`turn ${turn}`, () => t.tv.pub.turn === turn && t.tv.pub.subPhase === 'dica');
      const giver = t.players.find((p) => p.id === t.tv.pub.giverId); let [a, b] = t.players.filter((p) => p !== giver);
      await giver.until('the point', () => giver.priv?.target != null); const { target } = giver.priv;
      if (turn === 0) {
        const was = t.tv.pub.cold + t.tv.pub.hot; await giver.act('swap'); await t.tv.until('another pair', () => t.tv.pub.cold + t.tv.pub.hot !== was);
        await giver.until('one swap only', () => giver.priv.canSwap === false); check(giver.priv.target != null, 'still knows the point');
        await giver.act('clue', { text: `uns ${target}` }); await a.act('clue', { text: 'eu, eu!' }); same(t.tv.pub.subPhase, 'dica', 'no numbers, no strangers');
      }
      const point = giver.priv.target;
      await giver.act('clue', { text: ' sorvete  de ontem ' }); await t.tv.until('the clue', () => t.tv.pub.clue === 'sorvete de ontem');
      await a.act('guess', { value: point, done: false }); await giver.act('guess', { value: point, done: true });
      if (turn === 1) {
        const id = a.id; a.drop(); await sleep(150); const back = new Client('a again'); await back.ask('room:reconnect', { code: t.code, playerId: id });
        await back.until('own guess', () => back.priv?.myGuess === point); await back.until('the table', () => back.pub);
        const first = (event) => back.log.findIndex((l) => l.event === event); check(first('game:private') < first('game:state'), 'own guess comes before the screen that shows it'); check(back.pub.target === null && back.priv.target === null, 'still a secret'); t.players[t.players.indexOf(a)] = back; a = back;
      }
      same([t.tv.pub.subPhase, t.tv.pub.guesses], ['palpite', null], 'guesses are nobody else\'s business');
      await a.act('guess', { value: point, done: true }); await b.act('guess', { value: point > 50 ? 0 : 100, done: true });
      await t.tv.until('the reveal', () => t.tv.pub.subPhase === 'revelacao'); same(t.tv.pub.target, point, 'now everybody knows');
      for (const c of [t.tv, a, b]) for (const l of c.log) {
        if (l.event === 'game:private') check((l.data.privateState ?? l.data.state ?? l.data).target == null || c.log.some((x) => x.data?.publicState?.giverId === c.id), `${c.label} was told the point`);
        if (l.event === 'game:state' && l.data.publicState.subPhase !== 'revelacao') check(l.data.publicState.target === null && l.data.publicState.guesses === null, 'public before time');
      }
      await t.tv.until('results', () => t.tv.results?.publicState.turn === turn, 12_000);
      same([a, b, giver].map((p) => t.tv.results.phaseScores[p.id]), [300, 0, 150], 'points'); for (const [id, n] of Object.entries(t.tv.results.phaseScores)) total[id] = (total[id] ?? 0) + n;
      await next(t);
    }
    await t.tv.until('over', () => t.tv.over);
    for (const p of t.tv.over.players) same(p.score, total[p.id], 'the total adds up');
    check(t.tv.over.awards.every((x) => x.title && x.detail && x.ids.length) && t.tv.over.awards.some((x) => x.title === 'Na Mosca'), 'little trophies'); check(!('record' in t.tv.over), 'no record here');
  },

  async 'ta-quente: in teams'() {
    const t = await table('ta-quente', 3), settings = { quenteMode: 'grupo' };
    const few = await t.tv.ask('host:start-game', { settings }); check(!few.ok && /4/.test(few.error), 'three are too few for teams');
    for (const [i, n] of ['P4', 'P5'].entries()) t.players.push(await seat(t.code, n, i + 3));
    await start(t, { settings }); same([t.tv.pub.subPhase, t.tv.pub.totalTurns], ['times', 6], 'three clues each side');
    await t.tv.until('clue time', () => t.tv.pub.subPhase === 'dica', 10_000);
    const giver = t.players.find((p) => p.id === t.tv.pub.giverId); await giver.until('point', () => giver.priv?.target != null); const { target } = giver.priv;
    await giver.act('clue', { text: 'morno' }); const side = (id) => (t.tv.pub.teams[0].ids.includes(id) ? 0 : 1);
    for (const p of t.players) if (p !== giver) await p.act('guess', { value: side(p.id) === 0 ? target : target > 50 ? 0 : 100, done: true });
    await t.tv.until('results', () => t.tv.results, 12_000); const { teams, teamPoints } = t.tv.results.publicState;
    same([teamPoints, teams.map((x) => x.score)], [[300, 0], [300, 0]], 'the average of each side'); for (const p of t.players) same(t.tv.results.phaseScores[p.id], side(p.id) ? 0 : 300, 'everybody in the team');
  },

  async 'saideira: last one standing, and the pest'() {
    const t = await table('saideira', 4); await start(t, { rounds: 1, settings: { saideiraLives: 2 } });
    const [good, , victim, pest] = t.players, seen = new Set(); let thrown = 0, best = 0;
    for (let no = 1; !t.tv.results; no++) {
      await t.tv.until(`order ${no}`, () => t.tv.pub.no === no && t.tv.pub.subPhase === 'ordem', 9000);
      check(t.tv.pub.challenge === null, 'the task is a surprise'); check(!seen.has(t.tv.pub.kind), 'no task repeats so soon'); seen.add(t.tv.pub.kind);
      const lives = { ...t.tv.pub.lives }, playing = t.players.filter((p) => lives[p.id] > 0);
      if (thrown) check(!pest.priv.canThrow, 'one napkin a round');
      else if (!lives[pest.id]) {
        await pest.until('a napkin', () => pest.priv.canThrow); await good.act('throw', { targetId: victim.id }); await pest.act('throw', { targetId: pest.id }); await pest.act('throw', { targetId: victim.id });
        await pest.until('aim', () => pest.priv.aim === victim.id); same(t.tv.pub.thrown, [], 'nobody is warned'); thrown = no;
      }
      await t.tv.until('the task', () => t.tv.pub.subPhase === 'valendo'); const c = t.tv.pub.challenge;
      if (thrown === no) { same(t.tv.pub.thrown, [{ from: pest.id, to: victim.id }], 'one napkin in the air'); await victim.until('the napkin', () => victim.priv.napkinFrom === pest.label); same(good.priv.napkinFrom, null, 'only in one face'); }
      // First only the pest fails, then only the victim, then everybody but one
      const failing = !thrown ? [pest] : thrown === no ? [victim] : playing.filter((p) => p !== good);
      await sleep(60); for (const p of playing) await p.act('done', { no, ms: p === good ? 20 : 60, value: failing.includes(p) ? (c.kind === 'quieto' ? true : null) : solve(c) });
      await t.tv.until('the verdict', () => t.tv.pub.verdict); const v = t.tv.pub.verdict; if (v.best?.id === good.id) best++;
      same(v.losers.slice().sort(), failing.map((p) => p.id).sort(), 'whoever fails pays'); same(v.back, thrown === no ? [pest.id] : [], 'the pest comes back');
      for (const p of t.players) same(t.tv.pub.lives[p.id], thrown === no && p === pest ? 1 : lives[p.id] - (failing.includes(p) ? 1 : 0), `beers of ${p.label}`);
      await t.tv.until('what is next', () => t.tv.results || t.tv.pub.no > no || t.tv.pub.subPhase === 'fim', 9000);
      if (t.tv.pub.subPhase === 'fim') await t.tv.until('results', () => t.tv.results, 9000);
    }
    check(thrown, 'the napkin flew'); same(t.tv.results.publicState.champions, [good.id], 'champion');
    await next(t); await t.tv.until('over', () => t.tv.over); same(t.tv.over.players[0].id, good.id, 'winner');
    const award = (title) => t.tv.over.awards.find((a) => a.title === title)?.ids; same([best ? award('Dedo de Ouro') : [good.id], award('Chato Profissional')], [[good.id], [pest.id]], 'little trophies');
  },

  async 'saideira: two barrels'() {
    const t = await table('saideira', 4); await start(t, { rounds: 1, settings: { saideiraMode: 'grupo', saideiraLives: 2 } }); same([t.tv.pub.subPhase, t.tv.pub.pools], ['times', [4, 4]], 'two beers each');
    for (let no = 1; no <= 2; no++) {
      await t.tv.until(`task ${no}`, () => t.tv.pub.no === no && t.tv.pub.subPhase === 'valendo', 14_000); const c = t.tv.pub.challenge, [a] = t.tv.pub.teams;
      for (const p of t.players) await p.act('done', { no, ms: 10, value: a.ids.includes(p.id) ? solve(c) : c.kind === 'quieto' ? true : null });
      await t.tv.until('verdict', () => t.tv.pub.subPhase === 'placar'); same(t.tv.pub.pools, [4, 4 - 2 * no], 'the barrel empties');
    }
    await t.tv.until('results', () => t.tv.results, 12_000); same([t.tv.results.publicState.wonBy, Object.values(t.tv.results.phaseScores).sort()], [0, [0, 0, 100, 100]], 'the round is theirs');
  },

  async 'sai um chope: shouting, serving and the record'() {
    const t = await table('sai-um-chope', 3), settings = { chopePace: 'calmo' }; await start(t, { settings });
    for (const p of t.players) await p.until('buttons', () => p.priv?.buttons.length === 4); same(new Set(t.players.flatMap((p) => p.priv.buttons)).size, 12, 'every button is somebody\'s alone');
    const serve = async () => { const h = t.players.find((p) => p.priv?.order); if (!h) return sleep(60); const { item, id } = h.priv.order, o = t.players.find((p) => p.priv.buttons.includes(item)); await o.act('press', { item }); await h.until('the next', () => h.priv.order?.id !== id); };
    await t.tv.until('open', () => t.tv.pub.subPhase === 'valendo', 9000);
    while (t.tv.pub.bars[0].served < 6) await serve(); same(t.tv.pub.bars[0].score, 60, 'ten each in the first shift'); check(t.tv.pub.feed.at(-1).item, 'the TV tells what was served');
    for (const c of [t.tv, ...t.players]) for (const l of c.log) if (l.event === 'game:state') for (const o of l.data.publicState.bars[0].orders) check(!('item' in o), 'the order is not public');
    // Phone drops with an order in hand: nobody pays, and it gets its buttons back
    const [gone] = t.players, had = gone.priv.buttons, left = t.tv.pub.bars[0].patience; gone.drop(); await sleep(400); same([t.tv.pub.bars[0].patience, t.tv.pub.bars[0].orders.some((o) => o.holderId === gone.id)], [left, false], 'nobody pays');
    const back = new Client('back'); await back.ask('room:reconnect', { code: t.code, playerId: gone.id }); await back.until('buttons', () => back.priv?.buttons.length); same(back.priv.buttons, had, 'same buttons'); t.players[0] = back;
    const ruin = async () => { while (!t.tv.results) { for (const p of t.players) { const wanted = t.players.map((x) => x.priv?.order?.item), item = p.priv?.buttons.find((i) => !wanted.includes(i)); if (item !== undefined && !p.priv.frozenMs) await p.act('press', { item }); } await sleep(120); } };
    await ruin(); same([t.tv.results.publicState.closed, t.tv.results.publicState.subPhase], [true, 'fim'], 'out of patience'); await next(t); await t.tv.until('over', () => t.tv.over);
    const first = t.tv.over.record; check(first.value >= 60 && first.previous === null, 'first record'); for (const p of t.tv.over.players) same(p.score, first.value, 'together');
    // A worse night leaves the record alone
    check((await t.tv.ask('host:select-game', { gameId: 'sai-um-chope' })).ok, 'again'); await t.tv.until('lobby', () => t.tv.room.phase === 'library'); same(t.tv.room.records, { 'sai-um-chope': first.value }, 'on the wall');
    await start(t, { settings }); await t.tv.until('open', () => t.tv.pub.subPhase === 'valendo', 9000); await ruin(); await next(t); await t.tv.until('over', () => t.tv.over);
    check(t.tv.over.record.previous === first.value && t.tv.over.record.value < first.value, 'not beaten'); same(t.tv.room.records['sai-um-chope'], first.value, 'still on the wall');
  },

  async 'sai um chope: two bars'() {
    const t = await table('sai-um-chope', 3), settings = { chopeMode: 'rivais' }; const few = await t.tv.ask('host:start-game', { settings }); check(!few.ok && /4/.test(few.error), 'three are too few');
    t.players.push(await seat(t.code, 'P4', 3)); await start(t, { settings }); same([t.tv.pub.subPhase, t.tv.pub.bars.map((b) => b.ids.length)], ['times', [2, 2]], 'two crews');
    await t.tv.until('open', () => t.tv.pub.subPhase === 'valendo', 16_000); const crew = (k) => t.players.filter((p) => t.tv.pub.bars[k].ids.includes(p.id));
    while (!t.tv.pub.bars[0].closedMs) for (const p of crew(0)) { const wanted = crew(0).map((x) => x.priv?.order?.item), item = p.priv?.buttons.find((i) => !wanted.includes(i)); if (item !== undefined && !p.priv.frozenMs) await p.act('press', { item }); await sleep(100); }
    const h = crew(1).find((p) => p.priv.order); if (h) await crew(1).find((p) => p.priv.buttons.includes(h.priv.order.item)).act('press', { item: h.priv.order.item });
    same([t.tv.pub.subPhase, t.tv.pub.bars[0].orders.length], ['valendo', 0], 'the other bar goes on'); await t.tv.until('open again', () => !t.tv.pub.bars[0].closedMs, 11_000); check(t.tv.pub.bars[0].patience >= t.tv.pub.bars[0].maxPatience - 1, 'everybody calm again');
    check((await t.tv.ask('host:cancel-game')).ok, 'stops half way'); await t.tv.until('lobby', () => t.tv.room.phase === 'library'); same(t.tv.room.records, {}, 'no record for half a game');
  },

  async 'aldeia: secrets, spirits and a vote'() {
    const { t, by, all } = await village();
    const wolf = by('lobo')[0], teller = by('cartomante')[0], [v1] = by('aldeao');
    const night = async (victim, asked) => {
      await t.tv.until('night', () => t.tv.pub.subPhase === 'noite', 15000);
      for (const p of all.filter((x) => t.tv.pub.aliveIds.includes(x.id))) await p.act('pick', { targetId: p === wolf ? victim.id : p === teller ? asked.id : wolf.id });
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
      await t.tv.until('vote', () => t.tv.pub.subPhase === 'votacao');
      await v1.act('vote', { targetId: teller.id });
      for (const p of living) await p.act('vote', { targetId: pick(p) });
    };
    await vote(() => null);
    await t.tv.until('nobody leaves', () => t.tv.pub.news?.cause === 'voto');
    same([t.tv.pub.news.victim, t.tv.pub.dead.length], [null, 1], 'no agreement, and the dead cannot vote');
    await night(by('aldeao')[1], wolf);
    await v1.until('question', () => v1.priv.spiritQuestion?.targetId === wolf.id);
    await v1.act('answer', { yes: true });
    await teller.until('reading', () => teller.priv.readings.length);
    same(teller.priv.readings[0], { targetId: wolf.id, targetName: wolf.label, yes: 1, no: 0 }, 'the dead spoke');
    for (const p of all) if (p !== teller && p !== v1) check(!(p.priv.readings ?? []).length, 'only the teller hears it');
    await vote((p) => (p === wolf ? teller.id : wolf.id));
    await t.tv.until('the village wins', () => t.tv.pub.winner, 15000);
    same(t.tv.pub.winner, 'aldeia', 'winner');
    await t.tv.until('results', () => t.tv.results, 12000);
    for (const p of all) same(t.tv.results.phaseScores[p.id], ['lobo', 'bobo'].includes(p.role) ? 0 : 1000, `${p.role} points`);
  },

  async 'aldeia: the fool wins by dying'() {
    const { t, by, all } = await village();
    const fool = by('bobo')[0];
    await t.tv.until('night', () => t.tv.pub.subPhase === 'noite', 15000);
    for (const p of all) await p.act('pick', { targetId: p === fool ? all.find((x) => x !== fool).id : fool.id });
    await t.tv.until('the end', () => t.tv.pub.winner, 20000);
    same(t.tv.pub.winner, 'bobo', 'winner');
    await t.tv.until('results', () => t.tv.results, 12000);
    for (const p of all) same(t.tv.results.phaseScores[p.id], p === fool ? 1000 : 0, `${p.role} points`);
    await next(t);
    await t.tv.until('over', () => t.tv.over);
    same(t.tv.over.players.filter((p) => p.wins).map((p) => p.id), [fool.id], 'one trophy');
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
