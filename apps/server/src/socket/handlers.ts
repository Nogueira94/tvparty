import { networkInterfaces } from 'node:os';
import type { Server, Socket } from 'socket.io';
import { AVATARS } from '@tv-party-games/shared';
import type {
  ClientToServerEvents,
  GameInfo,
  GenericResponse,
  ServerToClientEvents,
} from '@tv-party-games/shared';
import type { RoomManager } from '../engine/room-manager.js';
import type { Room } from '../engine/room.js';
import { GameRunner } from '../engine/game-runner.js';
import { gameRegistry, gameInfoList } from '../games/registry.js';
import type { ContentStore } from '../content/store.js';
import { report } from '../log.js';
import { addressOf, Bucket } from './limits.js';
import type { Limits, Visitors } from './limits.js';

type IO = Server<ClientToServerEvents, ServerToClientEvents>;
type Sock = Socket<ClientToServerEvents, ServerToClientEvents>;

const MAX_ROOM_PLAYERS = 20;
const BURST = 2.5;           // seconds of messages that may come at once, after a pause
const PATIENCE = 200;        // messages thrown away before the door is closed
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

/** First private IPv4 of this machine, so the QR code never points at localhost. */
function getLanIp(): string | null {
  // A container only sees its own network: whoever starts it says the address, or leaves it empty
  const given = process.env['LAN_IP'];
  if (given !== undefined) return given || null;
  const all = Object.values(networkInterfaces())
    .flatMap((list) => list ?? [])
    .filter((i) => i.family === 'IPv4' && !i.internal)
    .map((i) => i.address);
  return all.find((a) => /^(192\.168|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a)) ?? all[0] ?? null;
}

/** The TV that opened "localhost" needs another address for the QR code. Nobody else has to know it. */
const openedHere = (host: string | undefined) => /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host ?? '');

/** Whatever a device sent. Nothing in it can be trusted to be there, or to have the right type. */
type Loose = Record<string, unknown>;
type Reply = (res: GenericResponse & Record<string, unknown>) => void;

/** What the handlers need from the server. */
export interface Services {
  rooms: RoomManager;
  store: ContentStore;
  visitors: Visitors;
  limits: Limits;
  behindProxy: boolean;
}

/** Only accept round counts the game actually offers. */
function resolveRounds(info: GameInfo, wanted: unknown): number {
  return typeof wanted === 'number' && info.roundOptions?.includes(wanted) ? wanted : info.totalRounds;
}

export function registerHandlers(io: IO, socket: Sock, { rooms, store, visitors, limits, behindProxy }: Services): void {
  const address = addressOf(socket.handshake.address, socket.handshake.headers['x-forwarded-for'], behindProxy);
  const visitor = visitors.get(address);
  if (visitor.connections >= limits.connectionsPerAddress || io.engine.clientsCount > limits.connections) { socket.disconnect(true); return; }
  visitor.connections++;

  // Too fast: the message is thrown away. Too fast for too long: so is the connection
  const speed = new Bucket(limits.messagesPerSecond * BURST, limits.messagesPerSecond * 60), patience = new Bucket(PATIENCE, PATIENCE);
  socket.use((packet, next) => {
    if (speed.take()) { next(); return; }
    if (!patience.take()) { socket.disconnect(true); return; }
    const reply: unknown = packet.at(-1);
    // Without an answer, the phone that is drawing sends the same piece again a little later
    if (typeof reply === 'function' && packet[0] !== 'game:draw') (reply as Reply)({ ok: false, error: 'Calma! Uma coisa de cada vez.' });
  });

  /**
   * The only way in. The payload may be missing or be anything, the answer may not be wanted, and an error costs
   * this message and nothing else.
   */
  function on(event: keyof ClientToServerEvents, act: (payload: Loose, reply: Reply) => void): void {
    socket.on(event, ((...args: unknown[]) => {
      const last = args.at(-1), first = args[0];
      let waiting = typeof last === 'function';
      const reply: Reply = (res) => { if (waiting) { waiting = false; (last as Reply)(res); } };
      try {
        act(typeof first === 'object' && first !== null ? (first as Loose) : {}, reply);
      } catch (e) {
        report(event, e);
        reply({ ok: false, error: 'Algo deu errado. Tente de novo.', ...(event === 'game:draw' && { count: -1 }) });
      }
    }) as never);
  }

  /** `secret` only goes along when the seat is new. */
  function sync(room: Room, myPlayerId: string, secret?: string): void {
    socket.emit('room:sync', {
      room: room.toPublicState(),
      myPlayerId,
      availableGames: gameInfoList,
      lanIp: myPlayerId === room.hostId && openedHere(socket.handshake.headers.host) ? getLanIp() : null,
      ...(secret !== undefined && { secret }),
    });
  }

  /** The room of this connection, and who it is there. */
  function seat(): { room: Room; id: string } | null {
    const room = rooms.getBySocketId(socket.id), id = room?.getPlayerIdBySocket(socket.id);
    return room && id !== undefined ? { room, id } : null;
  }

  /** One person, one seat: a phone that opens the room again takes it over from the tab it had before. */
  function takeOver(room: Room, id: string): void {
    const before = room.getSocketId(id), other = before !== undefined && before !== socket.id ? io.sockets.sockets.get(before) : undefined;
    void other?.leave(room.code);
    other?.emit('room:moved');
  }

  /** Somebody who was already here sits down again, and sees what is going on. */
  function sitAgain(room: Room, id: string, reply: Reply): void {
    takeOver(room, id);
    void socket.join(room.code);
    const player = room.reconnectPlayer(id, socket.id)!; // the callers know that there is one
    reply({ ok: true, playerId: id, room: room.toPublicState() });
    socket.to(room.code).emit('room:player-reconnected', { player });
    sync(room, id);
    room.gameRunner?.sendOwn(socket.id, id);
    room.gameRunner?.playersChanged();
    room.gameRunner?.syncTo(socket.id, id);
  }

  /** Gets up. From the TV this closes the room for everyone. */
  function leave(): void {
    const at = seat();
    if (!at) return;
    const { room, id } = at;
    if (id === room.hostId) {
      socket.to(room.code).emit('room:closed');
      rooms.delete(room.code);
      io.in(room.code).socketsLeave(room.code);
    } else {
      room.removePlayer(id);
      void socket.leave(room.code);
      io.to(room.code).emit('room:player-left', { playerId: id });
      room.gameRunner?.playersChanged();
    }
  }

  /** Only for the TV of a room. */
  function onHost(event: keyof ClientToServerEvents, act: (room: Room, payload: Loose) => GenericResponse): void {
    on(event, (payload, reply) => {
      const at = seat();
      if (!at) reply({ ok: false, error: 'Sala não encontrada.' });
      else if (at.id !== at.room.hostId) reply({ ok: false, error: 'Só a TV pode fazer isso.' });
      else reply({ ...act(at.room, payload) });
    });
  }

  function backToLibrary(room: Room): void {
    room.stopGame();
    room.setPhase('library');
    io.to(room.code).emit('room:phase-changed', { phase: 'library', room: room.toPublicState() });
  }

  // ── room:create ────────────────────────────────────────────────────────────
  on('room:create', (payload, reply) => {
    const full = () => reply({ ok: false, error: 'O bar está lotado. Tente de novo daqui a pouco.' });
    if (!visitor.newRooms.take()) { full(); return; }
    leave(); // one connection, one seat: the room of before closes, and makes space for this one
    const tvId = typeof payload['tvId'] === 'string' && UUID.test(payload['tvId']) ? payload['tvId'] : null;
    const room = rooms.create(socket.id, tvId, address);
    if (!room) { full(); return; }
    // Nobody waits for this: at worst something comes back sooner than it should
    if (tvId) void store.seen(tvId).then((before) => room.recall(before));
    void socket.join(room.code);
    reply({ ok: true, code: room.code, playerId: room.hostId, room: room.toPublicState() });
    sync(room, room.hostId, room.lock(room.hostId));
  });

  // ── room:join ──────────────────────────────────────────────────────────────
  // Joining mid-game is fine: the runner treats newcomers as spectators.
  on('room:join', (payload, reply) => {
    // Before looking: a program that tries every code must not learn which ones exist
    if (visitor.wrongCodes.rest < 1) { reply({ ok: false, error: 'Muitos códigos errados. Espere um minuto e tente de novo.' }); return; }
    const room = rooms.get(String(payload['code'] ?? ''));
    if (!room) { visitor.wrongCodes.take(); reply({ ok: false, error: 'Não encontrei essa sala. Confira o código na TV.' }); return; }

    // A double tap on "Entrar" must not create the same person twice
    const already = room.getPlayerIdBySocket(socket.id);
    if (already) { reply({ ok: true, playerId: already, room: room.toPublicState() }); return; }

    // Nor does the same phone in another tab. The secret says whose seat it is, as in room:reconnect
    const had = payload['seat'] as Loose | null | undefined, mine = had?.['playerId'];
    const known = room.opens(mine, had?.['secret']) && mine !== room.hostId ? mine : null;
    if (known && room.players.has(known)) { leave(); sitAgain(room, known, reply); return; }

    const name = String(payload['name'] ?? '').trim(), avatar = AVATARS.find((a) => a.id === payload['avatarId']);
    if (!name) { reply({ ok: false, error: 'Digite seu nome.' }); return; }
    if (!avatar) { reply({ ok: false, error: 'Escolha um personagem.' }); return; }
    if (room.players.size >= MAX_ROOM_PLAYERS) { reply({ ok: false, error: 'O balcão está cheio (20 jogadores).' }); return; }

    leave();
    const player = (known && room.welcomeBack(known, name, avatar.id, socket.id)) || room.addPlayer(name, avatar.id, socket.id);
    void socket.join(room.code);

    reply({ ok: true, playerId: player.id, room: room.toPublicState() });
    socket.to(room.code).emit('room:player-joined', { player });
    sync(room, player.id, room.lock(player.id));
    if (player.id === known) room.gameRunner?.playersChanged(); // back to the match it had left
    room.gameRunner?.syncTo(socket.id, player.id);
  });

  // ── room:reconnect ─────────────────────────────────────────────────────────
  // Only with the secret of the seat. Every refusal says the same, so it does not tell which rooms exist
  on('room:reconnect', (payload, reply) => {
    const room = rooms.get(String(payload['code'] ?? '')), id = payload['playerId'];
    if (!room?.opens(id, payload['secret']) || (id !== room.hostId && !room.players.has(id))) { reply({ ok: false, error: 'Esta sala já fechou.' }); return; }

    const now = seat();
    if (now && (now.room !== room || now.id !== id)) leave();

    if (id === room.hostId) {
      void socket.join(room.code);
      room.reconnectHostSocket(socket.id);
      reply({ ok: true, room: room.toPublicState() });
      sync(room, id);
      socket.to(room.code).emit('room:host-status', { connected: true });
      room.gameRunner?.sendOwn(socket.id, id);
      room.gameRunner?.syncTo(socket.id, id);
      return;
    }
    sitAgain(room, id, reply);
  });

  // ── room:here ──────────────────────────────────────────────────────────────
  on('room:here', (_payload, reply) => reply({ ok: seat() !== null }));

  // ── room:leave ─────────────────────────────────────────────────────────────
  on('room:leave', (_payload, reply) => {
    leave();
    reply({ ok: true });
  });

  // ── host:select-game ───────────────────────────────────────────────────────
  onHost('host:select-game', (room, payload) => {
    const game = gameRegistry.get(String(payload['gameId']));
    if (!game) return { ok: false, error: 'Jogo não encontrado.' };
    if (['countdown', 'playing', 'phase_results'].includes(room.phase)) {
      return { ok: false, error: 'Termine primeiro o jogo atual.' };
    }
    room.currentGameId = game.info.id;
    room.currentGameName = game.info.name;
    backToLibrary(room);
    return { ok: true };
  });

  // ── host:start-game ────────────────────────────────────────────────────────
  onHost('host:start-game', (room, payload) => {
    if (room.phase !== 'library') {
      return { ok: false, error: room.currentGameId ? 'O jogo já começou.' : 'Escolha um jogo primeiro.' };
    }
    const game = room.currentGameId ? gameRegistry.get(room.currentGameId) : undefined;
    if (!game) return { ok: false, error: 'Escolha um jogo primeiro.' };

    const count = room.getPlayerList().filter((p) => p.connected).length;
    const { minPlayers, maxPlayers, evenPlayers } = game.info;
    if (count < minPlayers) {
      return { ok: false, error: `Este jogo precisa de pelo menos ${minPlayers} jogador${minPlayers === 1 ? '' : 'es'}.` };
    }
    if (count > maxPlayers) return { ok: false, error: `Este jogo é para no máximo ${maxPlayers} jogadores.` };
    if (evenPlayers && count % 2) return { ok: false, error: 'Este jogo é em duplas: precisa de um número par de jogadores.' };
    const wanted = payload['settings'], settings = typeof wanted === 'object' && wanted !== null ? (wanted as Loose) : {};
    const refused = game.refuse?.(count, settings);
    if (refused) return { ok: false, error: refused };

    room.stopGame();
    const runner = new GameRunner(game, room, io, settings, store);
    room.startGame(game, runner, resolveRounds(game.info, payload['rounds']));
    room.setPhase('countdown');
    io.to(room.code).emit('room:phase-changed', { phase: 'countdown', room: room.toPublicState() });
    runner.start();
    return { ok: true };
  });

  // ── host:cancel-game ───────────────────────────────────────────────────────
  // The game stays selected, so the lobby is one press away from a restart.
  onHost('host:cancel-game', (room) => {
    backToLibrary(room);
    return { ok: true };
  });

  // ── host:next ──────────────────────────────────────────────────────────────
  onHost('host:next', (room) => {
    if (!room.gameRunner) return { ok: false, error: 'Nenhum jogo em andamento.' };
    return room.gameRunner.advance() ? { ok: true } : { ok: false, error: 'A rodada ainda não acabou.' };
  });

  // ── game:action ────────────────────────────────────────────────────────────
  on('game:action', (payload, reply) => {
    const at = seat();
    if (!at?.room.gameRunner) { reply({ ok: false, error: 'Nenhum jogo em andamento.' }); return; }
    const taken = at.room.gameRunner.handleAction(at.id, String(payload['type']), payload['data']);
    reply(taken ? { ok: true } : { ok: false, error: 'Não deu tempo.' });
  });

  // ── game:draw ──────────────────────────────────────────────────────────────
  on('game:draw', (payload, reply) => {
    const at = seat();
    reply({ ...(at?.room.gameRunner?.handleDraw(at.id, payload) ?? { ok: false, count: -1 }) });
  });

  // ── disconnect ─────────────────────────────────────────────────────────────
  socket.on('disconnect', () => {
    visitor.connections--;
    try {
      const at = seat();
      if (!at) return;
      const { room, id } = at;
      if (id === room.hostId) {
        room.disconnectHost();
        socket.to(room.code).emit('room:host-status', { connected: false });
        return;
      }
      if (!room.disconnectPlayer(socket.id)) return;
      socket.to(room.code).emit('room:player-disconnected', { playerId: id });
      room.gameRunner?.playersChanged();
    } catch (e) {
      report('disconnect', e);
    }
  });
}
