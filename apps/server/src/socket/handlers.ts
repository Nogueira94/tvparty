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

type IO = Server<ClientToServerEvents, ServerToClientEvents>;
type Sock = Socket<ClientToServerEvents, ServerToClientEvents>;

const MAX_ROOM_PLAYERS = 20;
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

/** Only accept round counts the game actually offers. */
function resolveRounds(info: GameInfo, wanted: unknown): number {
  return typeof wanted === 'number' && info.roundOptions?.includes(wanted) ? wanted : info.totalRounds;
}

export function registerHandlers(io: IO, socket: Sock, roomManager: RoomManager, store: ContentStore): void {

  function sync(room: Room, myPlayerId: string): void {
    socket.emit('room:sync', {
      room: room.toPublicState(),
      myPlayerId,
      availableGames: gameInfoList,
      lanIp: getLanIp(),
    });
  }

  /** Runs `fn` only when this socket is the TV of a room. */
  function asHost(cb: unknown, fn: (room: Room) => GenericResponse): void {
    const reply = typeof cb === 'function' ? (cb as (r: GenericResponse) => void) : () => {};
    const room = roomManager.getBySocketId(socket.id);
    if (!room) { reply({ ok: false, error: 'Sala não encontrada.' }); return; }
    if (room.getPlayerIdBySocket(socket.id) !== room.hostId) {
      reply({ ok: false, error: 'Só a TV pode fazer isso.' });
      return;
    }
    reply(fn(room));
  }

  function backToLibrary(room: Room): void {
    room.stopGame();
    room.setPhase('library');
    io.to(room.code).emit('room:phase-changed', { phase: 'library', room: room.toPublicState() });
  }

  // ── room:create ────────────────────────────────────────────────────────────
  socket.on('room:create', (payload, cb) => {
    try {
      const tvId = typeof payload?.tvId === 'string' && UUID.test(payload.tvId) ? payload.tvId : null;
      const room = roomManager.create(socket.id, tvId);
      // Nobody waits for this: at worst something comes back sooner than it should
      if (tvId) void store.seen(tvId).then((before) => room.recall(before));
      void socket.join(room.code);
      cb({ ok: true, code: room.code, playerId: room.hostId, room: room.toPublicState() });
      sync(room, room.hostId);
    } catch (err) {
      cb({ ok: false, error: String(err) });
    }
  });

  // ── room:join ──────────────────────────────────────────────────────────────
  // Joining mid-game is fine: the runner treats newcomers as spectators.
  socket.on('room:join', (payload, cb) => {
    const room = roomManager.get(String(payload?.code ?? ''));
    if (!room) { cb({ ok: false, error: 'Não encontrei essa sala. Confira o código na TV.' }); return; }

    const name = String(payload.name ?? '').trim();
    if (!name) { cb({ ok: false, error: 'Digite seu nome.' }); return; }
    if (!AVATARS.some((a) => a.id === payload.avatarId)) { cb({ ok: false, error: 'Escolha um personagem.' }); return; }
    if (room.players.size >= MAX_ROOM_PLAYERS) { cb({ ok: false, error: 'O balcão está cheio (20 jogadores).' }); return; }

    // A double tap on "Entrar" must not create the same person twice
    const already = room.getPlayerIdBySocket(socket.id);
    if (already) { cb({ ok: true, playerId: already, room: room.toPublicState() }); return; }

    const player = room.addPlayer(name, payload.avatarId, socket.id);
    void socket.join(room.code);

    cb({ ok: true, playerId: player.id, room: room.toPublicState() });
    socket.to(room.code).emit('room:player-joined', { player });
    sync(room, player.id);
    room.gameRunner?.syncTo(socket.id, player.id);
  });

  // ── room:reconnect ─────────────────────────────────────────────────────────
  socket.on('room:reconnect', (payload, cb) => {
    const room = roomManager.get(String(payload?.code ?? ''));
    if (!room) { cb({ ok: false, error: 'Esta sala já fechou.' }); return; }

    if (payload.playerId === room.hostId) {
      room.reconnectHostSocket(socket.id);
      void socket.join(room.code);
      cb({ ok: true, room: room.toPublicState() });
      sync(room, room.hostId);
      socket.to(room.code).emit('room:host-status', { connected: true });
      room.gameRunner?.sendOwn(socket.id, room.hostId);
      room.gameRunner?.syncTo(socket.id, room.hostId);
      return;
    }

    const player = room.reconnectPlayer(payload.playerId, socket.id);
    if (!player) { cb({ ok: false, error: 'Você não está mais nesta sala.' }); return; }

    void socket.join(room.code);
    cb({ ok: true, room: room.toPublicState() });
    socket.to(room.code).emit('room:player-reconnected', { player });
    sync(room, player.id);
    room.gameRunner?.sendOwn(socket.id, player.id);
    room.gameRunner?.playersChanged();
    room.gameRunner?.syncTo(socket.id, player.id);
  });

  // ── room:leave ─────────────────────────────────────────────────────────────
  socket.on('room:leave', (cb) => {
    const room = roomManager.getBySocketId(socket.id);
    const id = room?.getPlayerIdBySocket(socket.id);
    if (room && id === room.hostId) {
      socket.to(room.code).emit('room:closed');
      roomManager.delete(room.code);
      io.in(room.code).socketsLeave(room.code);
    } else if (room && id) {
      room.removePlayer(id);
      void socket.leave(room.code);
      io.to(room.code).emit('room:player-left', { playerId: id });
      room.gameRunner?.playersChanged();
    }
    cb({ ok: true });
  });

  // ── host:select-game ───────────────────────────────────────────────────────
  socket.on('host:select-game', (payload, cb) => asHost(cb, (room) => {
    const game = gameRegistry.get(payload?.gameId);
    if (!game) return { ok: false, error: 'Jogo não encontrado.' };
    if (['countdown', 'playing', 'phase_results'].includes(room.phase)) {
      return { ok: false, error: 'Termine primeiro o jogo atual.' };
    }
    room.currentGameId = game.info.id;
    room.currentGameName = game.info.name;
    backToLibrary(room);
    return { ok: true };
  }));

  // ── host:start-game ────────────────────────────────────────────────────────
  socket.on('host:start-game', (payload, cb) => asHost(cb ?? payload, (room) => {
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
    const settings = (payload?.settings ?? {}) as Record<string, unknown>;
    const refused = game.refuse?.(count, settings);
    if (refused) return { ok: false, error: refused };

    room.stopGame();
    const runner = new GameRunner(game, room, io, settings, store);
    room.startGame(game, runner, resolveRounds(game.info, payload?.rounds));
    room.setPhase('countdown');
    io.to(room.code).emit('room:phase-changed', { phase: 'countdown', room: room.toPublicState() });
    runner.start();
    return { ok: true };
  }));

  // ── host:cancel-game ───────────────────────────────────────────────────────
  // The game stays selected, so the lobby is one press away from a restart.
  socket.on('host:cancel-game', (cb) => asHost(cb, (room) => {
    backToLibrary(room);
    return { ok: true };
  }));

  // ── host:next ──────────────────────────────────────────────────────────────
  socket.on('host:next', (cb) => asHost(cb, (room) => {
    if (!room.gameRunner) return { ok: false, error: 'Nenhum jogo em andamento.' };
    return room.gameRunner.advance() ? { ok: true } : { ok: false, error: 'A rodada ainda não acabou.' };
  }));

  // ── game:action ────────────────────────────────────────────────────────────
  socket.on('game:action', (payload, cb) => {
    const reply = typeof cb === 'function' ? cb : () => {};
    const room = roomManager.getBySocketId(socket.id);
    const playerId = room?.getPlayerIdBySocket(socket.id);
    if (!room?.gameRunner || !playerId) { reply({ ok: false, error: 'Nenhum jogo em andamento.' }); return; }
    const taken = room.gameRunner.handleAction(playerId, String(payload?.type), payload?.data);
    reply(taken ? { ok: true } : { ok: false, error: 'Não deu tempo.' });
  });

  // ── game:draw ──────────────────────────────────────────────────────────────
  socket.on('game:draw', (payload, cb) => {
    const reply = typeof cb === 'function' ? cb : () => {};
    const room = roomManager.getBySocketId(socket.id);
    const playerId = room?.getPlayerIdBySocket(socket.id);
    reply((playerId && room?.gameRunner?.handleDraw(playerId, payload)) || { ok: false, count: -1 });
  });

  // ── disconnect ─────────────────────────────────────────────────────────────
  socket.on('disconnect', () => {
    const room = roomManager.getBySocketId(socket.id);
    if (!room) return;

    if (room.getPlayerIdBySocket(socket.id) === room.hostId) {
      room.hostConnected = false;
      socket.to(room.code).emit('room:host-status', { connected: false });
      return;
    }
    const player = room.disconnectPlayer(socket.id);
    if (!player) return;
    socket.to(room.code).emit('room:player-disconnected', { playerId: player.id });
    room.gameRunner?.playersChanged();
  });
}
