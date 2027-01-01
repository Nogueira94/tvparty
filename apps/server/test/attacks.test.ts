import { after, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { io as connect } from 'socket.io-client';
import type { Socket } from 'socket.io-client';
import type { GameDefinition } from '@tv-party-games/shared';
import { ContentStore } from '../src/content/store.js';
import { gameRegistry } from '../src/games/registry.js';
import { createGameServer } from '../src/server.js';
import type { GameServerOptions } from '../src/server.js';
import { LIMITS, MAX_MESSAGE_BYTES } from '../src/socket/limits.js';

// What a curious guest or a bored program may try. A real server and real sockets, each test with its own.

type Any = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
const until = async (what: string, fn: () => unknown, ms = 6000) => { for (const end = Date.now() + ms; Date.now() < end; await pause(10)) if (fn()) return; throw new Error(`never: ${what}`); };
const closing: (() => unknown)[] = [];
after(async () => { for (const fn of closing) await fn(); });

/** Errors are expected here, and counted: a mistake must be written down and must not go any further. */
const errors: string[] = []; console.error = (...args: unknown[]) => { errors.push(args.map(String).join(' ')); };

class Device {
  heard: { event: string; data: Any }[] = []; s: Socket;
  constructor(port: number, headers: Record<string, string> = {}) {
    this.s = connect(`http://localhost:${port}`, { transports: ['websocket'], forceNew: true, reconnection: false, extraHeaders: headers }); closing.push(() => this.s.disconnect());
    this.s.onAny((event: string, data: Any) => this.heard.push({ event, data }));
  }
  last(event: string): Any | undefined { return this.heard.filter((h) => h.event === event).at(-1)?.data; }
  ask(event: string, ...args: unknown[]): Promise<Any> { return this.s.timeout(3000).emitWithAck(event, ...args) as Promise<Any>; }
  get id(): string { return this.last('room:sync')!['myPlayerId']; }
  get secret(): string { return this.heard.find((h) => h.event === 'room:sync' && h.data['secret'])!.data['secret']; }
  async up() { await until('a connection', () => this.s.connected); return this; }
}

async function open(options: Partial<GameServerOptions> = {}) {
  const server = createGameServer({ store: new ContentStore({ decks: [], log: () => {} }), ...options }), port = await server.listen(0); closing.push(() => server.close());
  const device = (headers?: Record<string, string>) => new Device(port, headers);
  return {
    server, device,
    async room(phones = 2, gameId?: string) {
      const tv = device(), { code } = await tv.ask('room:create', {}); const list: Device[] = [];
      for (let i = 0; i < phones; i++) { const p = device(); assert.ok((await p.ask('room:join', { code, name: `P${i}`, avatarId: 'beer' }))['ok']); await until('the seat', () => p.last('room:sync')); list.push(p); }
      await until('the TV', () => tv.last('room:sync'));
      if (gameId) { assert.ok((await tv.ask('host:select-game', { gameId }))['ok']); const r = await tv.ask('host:start-game', {}); assert.ok(r['ok'], r['error']); }
      return { tv, code: code as string, phones: list };
    },
  };
}

// Most of the time goes by in countdowns, so they wait together
describe('attacks', { concurrency: true }, () => {
test('nobody takes the seat of the TV or of another player with what everybody can see', async () => {
  const { room, device } = await open(), { tv, code, phones: [ana, rui] } = await room(3, 'detective'), thief = device();
  await until('roles', () => ana!.last('game:private') && rui!.last('game:private'));
  const { hostId, players: list } = rui!.last('room:phase-changed')!['room'] as Any; assert.equal(hostId, tv.id); assert.ok(list.some((p: Any) => p['id'] === ana!.id), 'the ids are public');
  for (const playerId of [hostId, ana!.id]) for (const secret of [undefined, null, '', playerId, code, 'x'.repeat(5000), rui!.secret, { length: 32 }, [ana!.secret], 0, true]) assert.equal((await thief.ask('room:reconnect', { code, playerId, secret }))['ok'], false, String(secret));
  for (const playerId of [undefined, null, {}, [], '__proto__', 'constructor']) assert.equal((await thief.ask('room:reconnect', { code, playerId, secret: ana!.secret }))['ok'], false);
  assert.equal((await thief.ask('host:cancel-game'))['ok'], false); assert.equal((await rui!.ask('host:cancel-game'))['ok'], false); assert.deepEqual(thief.heard, [], 'the thief heard nothing');
  // The refusal does not say whether the room exists
  assert.deepEqual(await thief.ask('room:reconnect', { code, playerId: 'x', secret: 'x' }), await thief.ask('room:reconnect', { code: 'ZZZZ', playerId: 'x', secret: 'x' }));
  // The owners come back, and are still in charge
  const again = device(), { secret, id } = ana!; ana!.s.disconnect(); assert.ok((await again.ask('room:reconnect', { code, playerId: id, secret }))['ok']); await until('her own role', () => again.last('game:private')); assert.equal(again.id, id);
  const screen = device(); assert.ok((await screen.ask('room:reconnect', { code, playerId: hostId, secret: tv.secret }))['ok']); assert.ok((await screen.ask('host:cancel-game'))['ok']); assert.equal((await tv.ask('host:cancel-game'))['ok'], false, 'the old screen lost its seat');
});

test('a secret goes to its owner, once, and to nobody else', async () => {
  const { room } = await open(), { tv, phones } = await room(3, 'quiz-battle'), all = [tv, ...phones]; await until('the game', () => phones[0]!.last('game:state'));
  assert.equal(new Set(all.map((d) => d.secret)).size, 4); assert.ok(all.every((d) => d.secret.length >= 32));
  for (const d of all) { const text = JSON.stringify(d.heard); assert.equal(text.split(d.secret).length, 2, 'once'); assert.equal(text.split('"secret"').length, 2, 'and no other'); for (const o of all) if (o !== d) assert.ok(!text.includes(o.secret)); }
});

test('no message, however broken, costs more than itself', async () => {
  const { room, device, server } = await open(), { tv, code, phones: [ana] } = await room(2), before = errors.length;
  const events = ['room:create', 'room:join', 'room:reconnect', 'room:leave', 'host:select-game', 'host:start-game', 'host:cancel-game', 'host:next', 'game:action', 'game:draw', 'unknown', 'constructor', 'error'];
  const deep = JSON.parse(`${'['.repeat(3000)}${']'.repeat(3000)}`) as unknown;
  const junk: unknown[][] = [[], [null], [undefined, null], [0], ['x'], [[]], [{}], [{ code: { toString: 1 } }], [{ code, name: { toString: null }, avatarId: 'beer' }], [{ code, name: 'x', avatarId: { id: 'beer' } }], [{ code, playerId: { toString: 1 }, secret: {} }],
    [{ gameId: { toString: 1 } }], [{ gameId: '__proto__' }], [{ type: { toString: 1 }, data: null }], [{ type: 'x', data: deep }], [{ settings: 7, rounds: {} }], [{ settings: [null], rounds: -1 }], [Buffer.from('hello')], [{ turn: {}, from: [], ops: 'x' }], [1, 2, 3, 4], [JSON.parse('{"__proto__":{"ok":1},"code":"AAAA"}')]];
  for (const event of events) await Promise.all(junk.map(async (args) => {
    const quiet = device(), loud = device(); quiet.s.emit(event, ...args); quiet.s.emit(event, ...args, 'not a function');                // nobody waits for the answer
    if (event.includes(':')) assert.equal(typeof (await loud.ask(event, ...args))['ok'], 'boolean', `${event} ${JSON.stringify(args)?.slice(0, 60)}`); // and here somebody does
    await quiet.up(); quiet.s.disconnect(); loud.s.disconnect();
  }));
  assert.ok(errors.length > before, 'the errors were written down'); assert.equal(({} as Any)['ok'], undefined);
  assert.ok((await tv.ask('host:select-game', { gameId: 'quiz-battle' }))['ok']); assert.ok((await tv.ask('host:start-game', {}))['ok'], 'the room is still fine'); await until('the game', () => ana!.last('game:state')); assert.ok(server.rooms.get(code));
});

test('a mistake in one game ends that match, and the others go on', async () => {
  const quiz = gameRegistry.get('quiz-battle')!, boom = () => { throw new Error('boom, on purpose'); };
  const broken = (id: string, part: Partial<GameDefinition>) => { gameRegistry.set(id, { ...quiz, ...part, info: { ...quiz.info, id } } as GameDefinition); closing.push(() => gameRegistry.delete(id)); };
  let armed = false; const later = (name: 'getPublicState' | 'isPhaseOver' | 'getPhaseScores') => ({ [name]: (s: unknown) => (armed ? boom() : quiz[name](s)) }) as Partial<GameDefinition>;
  broken('b-start', { initialize: boom }); broken('b-tick', { tick: boom }); broken('b-played', { getPlayed: boom }); broken('b-private', { getPrivateState: boom }); broken('b-state', later('getPublicState')); broken('b-over', later('isPhaseOver')); broken('b-scores', later('getPhaseScores')); broken('b-action', { handleAction: boom });
  const { room } = await open(), good = await room(2, 'quiz-battle');
  await Promise.all(['b-start', 'b-tick', 'b-played', 'b-private', 'b-state', 'b-over', 'b-scores'].map(async (id) => {
    const t = await room(2, id); setTimeout(() => { armed = true; for (const p of t.phones) void p.ask('game:action', { type: 'answer', data: { optionIndex: 0 } }).catch(() => {}); }, 4500);
    await until(`${id}: the TV is told`, () => t.tv.last('error'), 9000); assert.match(t.tv.last('error')!['message'], /travou/); assert.equal(t.tv.last('room:phase-changed')!['phase'], 'library'); assert.equal(t.phones[0]!.last('error'), undefined);
    assert.equal(t.tv.last('room:phase-changed')!['room']['currentGameId'], id); assert.ok((await t.tv.ask('host:select-game', { gameId: 'code-breaker' }))['ok']); assert.ok((await t.tv.ask('host:start-game', {}))['ok'], 'and the table plays something else');
  }));
  // A message the game cannot digest does not even end the match
  const t = await room(2, 'b-action'); await until('the game', () => t.tv.last('game:state')); assert.equal((await t.phones[0]!.ask('game:action', { type: 'answer', data: {} }))['ok'], false); await pause(700); assert.equal(t.tv.last('error'), undefined);
  assert.equal(good.tv.last('error'), undefined); assert.ok((await good.phones[0]!.ask('game:action', { type: 'answer', data: { optionIndex: 1 } }))['ok']);
});

test('one connection has one room, and one address does not fill the server', async () => {
  const { device, server } = await open({ limits: { rooms: 12, roomsPerAddress: 5 }, behindProxy: true }), from = (ip: string) => device({ 'x-forwarded-for': `6.6.6.6, ${ip}` });
  const greedy = from('5.5.5.5'), first = (await greedy.ask('room:create', {}))['code']; for (let i = 0; i < 40; i++) await greedy.ask('room:create', {});
  assert.equal(server.rooms.size, 1, 'the one before is closed, and a refusal does not close the last'); assert.equal(server.rooms.get(first), undefined); assert.equal((await greedy.ask('host:select-game', { gameId: 'profile' }))['ok'], true);
  const others = Array.from({ length: 7 }, () => from('9.9.9.9')), answers: Any[] = []; for (const d of others) answers.push(await d.ask('room:create', {}));
  assert.deepEqual(answers.map((a) => a['ok']), [true, true, true, true, true, false, false]); assert.match(answers.at(-1)!['error'], /lotado/); assert.equal(server.rooms.size, 6);
  assert.ok((await from('8.8.8.8').ask('room:create', {}))['ok'], 'another address is not affected');
  for (let i = 0; i < 5; i++) assert.ok((await from('7.7.7.1').ask('room:create', {}))['ok']); assert.equal(server.rooms.size, 12); assert.equal((await from('7.7.7.3').ask('room:create', {}))['ok'], false, 'the whole server is full');
  // A room where nobody is gives its place to who arrives
  others[0]!.s.disconnect(); await until('an empty room', () => server.rooms.get(answers[0]!['code'])?.emptySince); assert.ok((await from('7.7.7.3').ask('room:create', {}))['ok']); assert.equal(server.rooms.size, 12); assert.equal(server.rooms.get(answers[0]!['code']), undefined);
});

test('guessing codes stops working before it is worth it', async () => {
  const { room, device } = await open(), { code } = await room(1), guesser = device(); let looked = 0;
  for (let i = 0; i < 200; i++) if (/Não encontrei/.test((await guesser.ask('room:join', { code: `Q${i}`, name: 'x', avatarId: 'beer' }))['error'])) looked++;
  assert.equal(looked, LIMITS.wrongCodesPerAddress); const right = await device().ask('room:join', { code, name: 'x', avatarId: 'beer' }); assert.equal(right['ok'], false, 'not even the right one says so'); assert.match(right['error'], /Espere/);
});

test('too many messages are thrown away, and then so is the connection', async () => {
  const { room, device } = await open(), { tv, code, phones: [ana, rui] } = await room(2, 'code-breaker'); await until('the game', () => ana!.last('game:state'));
  const from = Date.now(), answers = await Promise.all(Array.from({ length: 250 }, () => ana!.ask('game:action', { type: 'x' }))), most = 101 + ((Date.now() - from) / 1000) * LIMITS.messagesPerSecond;
  assert.ok(answers.filter((a) => a['ok']).length <= most); assert.match(answers.find((a) => !a['ok'])!['error'], /Calma/); assert.ok(ana!.s.connected);
  await pause(300); assert.ok((await ana!.ask('game:action', { type: 'x' }))['ok'], 'a little later everything is normal');
  for (let i = 0; i < 600; i++) ana!.s.emit('game:action', { type: 'x' }); await until('the door closes', () => !ana!.s.connected);
  assert.ok((await rui!.ask('game:action', { type: 'x' }))['ok']); await until('the table knows', () => tv.last('room:player-disconnected')); const back = device(); assert.ok((await back.ask('room:reconnect', { code, playerId: ana!.id, secret: ana!.secret }))['ok'], 'and she may come back');
});

test('a giant message costs the connection that sent it', async () => {
  const { room } = await open(), { tv, phones: [ana, rui] } = await room(2, 'code-breaker'); await until('the game', () => rui!.last('game:state'));
  assert.ok((await ana!.ask('game:action', { type: 'x', data: 'x'.repeat(MAX_MESSAGE_BYTES - 1000) }))['ok']); ana!.s.emit('game:action', { type: 'x', data: 'x'.repeat(MAX_MESSAGE_BYTES * 3) }); await until('out', () => !ana!.s.connected); assert.ok(rui!.s.connected && tv.s.connected);
});

test('one address does not take every connection', async () => {
  const { device } = await open({ limits: { connectionsPerAddress: 6 }, behindProxy: true }), from = (ip: string) => device({ 'x-forwarded-for': ip });
  const crowd = await Promise.all(Array.from({ length: 6 }, () => from('9.9.9.9').up())); const extra = from('9.9.9.9'); await until('refused', () => extra.s.disconnected && extra.s.active === false); await from('8.8.8.8').up();
  crowd[0]!.s.disconnect(); await pause(100); const next = await from('9.9.9.9').up(); await pause(150); assert.ok(next.s.connected);
});

test('the whole server has a last seat too', async () => {
  const { device } = await open({ limits: { connections: 3 } }), list = [await device().up(), await device().up(), await device().up()], extra = device(); await until('refused', () => extra.s.disconnected && extra.s.active === false);
  await pause(50); assert.ok(list.every((d) => d.s.connected)); list[0]!.s.disconnect(); await pause(100); const next = await device().up(); await pause(100); assert.ok(next.s.connected);
});

test('the private address is only for the TV that opened localhost', async () => {
  process.env['LAN_IP'] = '192.168.7.7'; closing.push(() => { delete process.env['LAN_IP']; });
  const { room, device } = await open(), { tv, phones: [ana] } = await room(1); assert.equal(tv.last('room:sync')!['lanIp'], '192.168.7.7'); assert.equal(ana!.last('room:sync')!['lanIp'], null);
  const outside = device({ host: 'game.example.com' }); await outside.ask('room:create', {}); await until('sync', () => outside.last('room:sync')); assert.equal(outside.last('room:sync')!['lanIp'], null);
});
});

describe('one phone, one person', { concurrency: true }, () => {
const seatOf = (d: Device) => ({ playerId: d.id, secret: d.secret });

test('the code scanned again, in another tab: the same seat, and the old tab is told', async () => {
  const { server, room, device } = await open(), { tv, code, phones: [ana, rui] } = await room(3, 'detective'); await until('roles', () => ana!.last('game:private'));
  const mine = ana!.last('game:private'); Object.assign(server.rooms.get(code)!.players.get(ana!.id)!, { wins: 3, score: 700 });
  const tab = device(), res = await tab.ask('room:join', { code, name: 'Outra', avatarId: 'ghost', seat: seatOf(ana!) });
  assert.deepEqual([res['ok'], res['playerId']], [true, ana!.id]); await until('the match', () => tab.last('game:private') && tab.last('game:state')); await until('the old tab', () => ana!.heard.some((h) => h.event === 'room:moved'));
  const list = server.rooms.get(code)!.getPlayerList(); assert.equal(list.length, 3); assert.deepEqual(list.filter((p) => p.id === ana!.id).map((p) => [p.name, p.avatarId, p.wins, p.score, p.connected]), [['P0', 'beer', 3, 700, true]]);
  assert.deepEqual(tab.last('game:private'), mine, 'the same role'); assert.equal(tab.last('room:sync')!['secret'], undefined, 'it already has the secret');
  // The old tab has nothing to say, hears no more, and closing it changes nothing
  const heard = ana!.heard.length; assert.equal((await ana!.ask('game:action', { type: 'x' }))['ok'], false); assert.ok((await tv.ask('host:cancel-game'))['ok']); await until('the lobby', () => tab.last('room:phase-changed')); assert.equal(ana!.heard.length, heard);
  ana!.s.disconnect(); await pause(150); assert.equal(server.rooms.get(code)!.players.get(tab.id)!.connected, true); assert.equal(rui!.last('room:player-disconnected'), undefined);
  // And back to the first one, as many times as they like
  const again = device(); assert.ok((await again.ask('room:reconnect', { code, ...seatOf(ana!) }))['ok']); await until('moved', () => tab.heard.some((h) => h.event === 'room:moved')); assert.equal(server.rooms.get(code)!.players.size, 3);
});

test('who leaves and comes back keeps the trophies, even with another name', async () => {
  const { server, room, device } = await open(), { code, tv, phones: [ana] } = await room(2), at = server.rooms.get(code)!, before = seatOf(ana!); Object.assign(at.players.get(ana!.id)!, { wins: 2, score: 50 });
  await ana!.ask('room:leave'); assert.equal(at.players.size, 1); await until('the TV', () => tv.last('room:player-left'));
  assert.equal((await device().ask('room:reconnect', { code, ...before }))['ok'], false, 'nothing brings them back on its own');
  const back = device(), res = await back.ask('room:join', { code, name: 'Ana Maria', avatarId: 'ghost', seat: before }); await until('the seat', () => back.last('room:sync'));
  assert.equal(res['playerId'], before.playerId); const p = at.players.get(before.playerId)!; assert.deepEqual([p.name, p.avatarId, p.wins, p.score, p.connected, at.players.size], ['Ana Maria', 'ghost', 2, 50, true, 2]);
  assert.notEqual(back.secret, before.secret); assert.equal((await device().ask('room:reconnect', { code, ...before }))['ok'], false, 'the old secret is over'); assert.ok((await device().ask('room:reconnect', { code, ...seatOf(back) }))['ok']);
});

test('who leaves in the middle of a match and comes back is still in it', async () => {
  const { room, device } = await open(), { code, phones: [ana, rui] } = await room(4, 'detective'); await until('roles', () => ana!.last('game:private')); const role = ana!.last('game:private'), seat = seatOf(ana!);
  await ana!.ask('room:leave'); await until('the table', () => rui!.last('room:player-left')); const back = device(); assert.ok((await back.ask('room:join', { code, name: 'P0', avatarId: 'beer', seat }))['ok']);
  await until('the match', () => back.last('game:private')); assert.ok(back.last('game:state')!['participants'].includes(seat.playerId)); assert.deepEqual(back.last('game:private')!['privateState'].myRole, role!['privateState'].myRole);
});

test('a seat that is not yours opens nothing: you come in as somebody new', async () => {
  const { server, room, device } = await open(), { tv, code, phones: [ana, rui] } = await room(2), at = server.rooms.get(code)!; at.players.get(ana!.id)!.wins = 5; let size = 2;
  const other = await room(1), wrong: unknown[] = [null, 'x', [], {}, { playerId: ana!.id }, { playerId: ana!.id, secret: rui!.secret }, { playerId: ana!.id, secret: '' }, { playerId: tv.id, secret: tv.secret }, { playerId: '__proto__', secret: ana!.secret }, seatOf(other.phones[0]!)];
  for (const seat of wrong) { const d = device(), r = await d.ask('room:join', { code, name: 'Novo', avatarId: 'beer', seat }); assert.ok(r['ok']); assert.equal(at.players.size, ++size); assert.ok(![ana!.id, rui!.id, tv.id].includes(r['playerId'])); assert.equal(at.players.get(r['playerId'])!.wins, 0); }
  assert.equal(ana!.last('room:moved'), undefined); assert.ok(ana!.s.connected); assert.ok((await ana!.ask('room:here'))['ok']);
});

test('coming and going does not fill the memory, and the last ones are remembered', async () => {
  const { server, room } = await open(), { code, phones } = await room(1), at = server.rooms.get(code)! as Any;
  const seats = Array.from({ length: 300 }, (_, i) => { const p = at['addPlayer'](`X${i}`, 'beer', `s${i}`), secret = at['lock'](p.id); at['removePlayer'](p.id); return { id: p.id, secret }; });
  assert.ok(at['departed'].size <= 40); assert.equal(at['locks'].size, 2 + at['departed'].size); assert.equal(at['opens'](seats[0]!.id, seats[0]!.secret), false); assert.ok(at['opens'](seats.at(-1)!.id, seats.at(-1)!.secret)); assert.ok(at['opens'](phones[0]!.id, phones[0]!.secret));
  // The points of a match that ended do not come back with them
  at['departed'].get(seats.at(-1)!.id).score = 900; at['stopGame'](); assert.equal(at['departed'].get(seats.at(-1)!.id).score, 0);
});

test('a phone that wakes up learns whether it still has a seat', async () => {
  const { room, device } = await open(), { tv, phones: [ana] } = await room(1); assert.deepEqual(await device().ask('room:here'), { ok: false }); assert.deepEqual(await ana!.ask('room:here'), { ok: true }); assert.deepEqual(await tv.ask('room:here'), { ok: true });
  await tv.ask('room:leave'); assert.deepEqual(await ana!.ask('room:here'), { ok: false });
});
});
