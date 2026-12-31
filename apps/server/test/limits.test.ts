import test from 'node:test';
import assert from 'node:assert/strict';
import { RoomManager } from '../src/engine/room-manager.js';
import { gameRegistry } from '../src/games/registry.js';
import { addressOf, Bucket, LIMITS, sameHouse, Visitors } from '../src/socket/limits.js';
import { clock, players } from './helpers.js';

type Any = Record<string, unknown>;

test('who is on the other side: the proxy only counts when there is one', () => {
  assert.equal(addressOf('::ffff:1.2.3.4', '9.9.9.9', false), '1.2.3.4'); assert.equal(addressOf('::ffff:172.18.0.2', '6.6.6.6, 9.9.9.9', true), '9.9.9.9'); assert.equal(addressOf('172.18.0.2', undefined, true), '172.18.0.2'); assert.equal(addressOf('172.18.0.2', ['1.1.1.1', '2.2.2.2'], true), '2.2.2.2');
  assert.equal(sameHouse('2001:db8:1:2:aaaa::1'), sameHouse('2001:0db8:0001:0002:bbbb:cccc:0:9')); assert.notEqual(sameHouse('2001:db8:1:2::1'), sameHouse('2001:db8:1:3::1')); assert.equal(sameHouse('::1'), '0:0:0:0::'); assert.equal(sameHouse('fe80::1%en0'), 'fe80:0:0:0::');
});

test('limits come back with time, and addresses are forgotten', () => {
  const pass = clock(), b = new Bucket(3, 60); assert.deepEqual([b.take(), b.take(), b.take(), b.take()], [true, true, true, false]); pass(1000); assert.deepEqual([b.take(), b.take()], [true, false]); pass(3_600_000); assert.ok(b.full); assert.equal(b.rest, 3);
  const v = new Visitors(LIMITS); v.get('a').wrongCodes.take(); v.get('b').connections++; v.get('c'); v.tidy(); assert.equal(v.size, 2); pass(600_000); v.tidy(); assert.equal(v.size, 1);
});

test('rooms: empty ones go away in time, and connections find theirs', () => {
  const pass = clock(), m = new RoomManager({ rooms: 100, roomsPerAddress: 100 }), used = m.create('tv1')!, unused = m.create('tv2')!, busy = m.create('tv3')!; const p = used.addPlayer('Ana', 'beer', 's1');
  assert.equal(m.getBySocketId('tv1'), used); assert.equal(m.getBySocketId('s1'), used); assert.equal(m.getBySocketId('zz'), undefined);
  used.disconnectHost(); assert.equal(used.emptySince, null, 'Ana is still there'); used.disconnectPlayer('s1'); unused.disconnectHost(); pass(31 * 60_000); m.cleanup(); assert.deepEqual([m.get(used.code), m.get(unused.code), m.get(busy.code)], [used, undefined, busy]); assert.equal(m.getBySocketId('tv2'), undefined);
  used.reconnectPlayer(p.id, 's9'); assert.deepEqual([m.getBySocketId('s1'), m.getBySocketId('s9'), used.emptySince], [undefined, used, null]); pass(5 * 3_600_000); m.cleanup(); assert.ok(m.get(used.code)); used.disconnectPlayer('s9'); pass(4 * 3_600_000 + 1); m.cleanup(); assert.equal(m.get(used.code), undefined); assert.equal(m.size, 1); m.destroy();
});

test('no option sent by a TV breaks a game or gives it an absurd size', () => {
  const KEYS = ['quizTimeLimitMs', 'profileGuessMode', 'profileGuessLimit', 'cluesMode', 'cluesWords', 'cluesTurnMs', 'cluesSkips', 'napkinDrawMode', 'napkinDrawTurnMs', 'napkinDrawCategory', 'hotOrColdMode', 'hotOrColdGuessMs', 'stopAnswerMs', 'lastCallMode', 'lastCallLives', 'orderUpMode', 'orderUpPace', 'powderKegTeams', 'powderKegFuseMs', 'villageDebateMs'];
  for (const [id, game] of gameRegistry) { const table = players(Math.max(6, game.info.minPlayers)), normal = JSON.stringify(game.getPublicState(game.initialize(table, game.info.totalRounds, {}))).length;
    for (const value of [1e12, -5, 0.5, null, '', 'x'.repeat(50_000), {}, [], ['group'], true, '__proto__', 'constructor', 'toString']) { const settings = Object.fromEntries(KEYS.map((k) => [k, value])); game.refuse?.(table.length, settings); const s = game.initialize(table, game.info.totalRounds, settings), pub = game.getPublicState(s) as Any; game.tick?.(s);
      assert.ok(JSON.stringify(pub).length < normal + 2000, `${id} repeats what the TV sent`); for (const [k, v] of Object.entries(pub)) if (/Ms$/.test(k) && typeof v === 'number') assert.ok(v >= 0 && v <= 600_000, `${id} ${k} ${v}`); }
  }
});
