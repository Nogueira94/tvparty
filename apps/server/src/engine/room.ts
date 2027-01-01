import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import type {
  Player,
  AvatarId,
  RoomPhase,
  RoomPublicState,
} from '@tv-party-games/shared';
import type { GameDefinition } from '@tv-party-games/shared';
import type { GameRunner } from './game-runner.js';
import { Bucket } from '../socket/limits.js';

/** A phone that leaves and comes back finds what it had. Only the last ones, so nobody fills the memory. */
const MAX_DEPARTED = 40;

const hashOf = (secret: string) => createHash('sha256').update(secret).digest();

export interface RoomOptions {
  code: string;
  hostSocketId: string;
  tvId?: string | null;
  address?: string;            // who opened it, for the limits
  seats?: Map<string, Room>;   // socket → room, shared by all the rooms
}

export class Room {
  readonly code: string;
  readonly createdAt: number = Date.now();
  phase: RoomPhase = 'waiting';
  players: Map<string, Player> = new Map();
  hostId: string;
  hostConnected = true;
  currentGameId: string | null = null;
  currentGameName: string | null = null;
  round: number = 0;
  totalRounds: number = 0;
  gameRunner: GameRunner | null = null;
  /** The best of the night in games that are played against a number. */
  records: Record<string, number> = {};
  /** A random number kept by the browser of the TV, to know what it has already played. */
  readonly tvId: string | null;
  /** Game → what was already played on this TV, the oldest first. */
  seen: Map<string, string[]> = new Map();

  // Map playerId → socketId for broadcasting private state
  private socketMap: Map<string, string> = new Map();
  /** playerId → hash of the secret that opens the seat. The ids are public: everybody in the room sees them. */
  private locks: Map<string, Buffer> = new Map();
  /** Who left by pressing the button, with the trophies of the night. Their lock stays too. */
  private readonly departed: Map<string, Player> = new Map();
  private readonly seats: Map<string, Room>;
  readonly address: string;
  /** Since when nobody is here. */
  emptySince: number | null = null;
  /** Matches that may still go to the statistics: a party plays fewer, and a program does not fill the disk. */
  readonly notes = new Bucket(20, 1);

  constructor(options: RoomOptions) {
    this.code = options.code;
    this.tvId = options.tvId ?? null;
    this.address = options.address ?? '';
    this.seats = options.seats ?? new Map();
    this.hostId = randomUUID();
    // TV host tracked in socketMap only — NOT added to players Map
    this.sit(this.hostId, options.hostSocketId);
  }

  private sit(id: string, socketId: string): void {
    const before = this.socketMap.get(id);
    if (before !== undefined) this.seats.delete(before);
    this.socketMap.set(id, socketId);
    this.seats.set(socketId, this);
    this.emptySince = null;
  }

  private stand(id: string): void {
    const socketId = this.socketMap.get(id);
    if (socketId !== undefined) this.seats.delete(socketId);
    this.socketMap.delete(id);
  }

  /** A new secret for this seat. It goes to that device alone, and here only its hash stays. */
  lock(id: string): string {
    const secret = randomBytes(24).toString('base64url');
    this.locks.set(id, hashOf(secret));
    return secret;
  }

  opens(id: unknown, secret: unknown): id is string {
    const hash = typeof id === 'string' ? this.locks.get(id) : undefined;
    return !!hash && typeof secret === 'string' && timingSafeEqual(hash, hashOf(secret));
  }

  /** The room is over: nobody sits here any more. */
  close(): void {
    this.gameRunner?.destroy();
    for (const id of [...this.socketMap.keys()]) this.stand(id);
    this.locks.clear();
    this.departed.clear();
  }

  addPlayer(name: string, avatarId: AvatarId, socketId: string): Player {
    const player: Player = {
      id: randomUUID(),
      name: this.uniqueName(name),
      avatarId,
      score: 0,
      wins: 0,
      connected: true,
      isHost: false,
      joinedAt: Date.now(),
    };
    this.players.set(player.id, player);
    this.sit(player.id, socketId);
    return player;
  }

  /** Somebody who had left: a new name and a new face if they want, and the points and trophies of before. */
  welcomeBack(playerId: string, name: string, avatarId: AvatarId, socketId: string): Player | null {
    const before = this.departed.get(playerId);
    if (!before) return null;
    this.departed.delete(playerId);
    const player: Player = { ...before, name: this.uniqueName(name), avatarId, connected: true };
    this.players.set(playerId, player);
    this.sit(playerId, socketId);
    return player;
  }

  private uniqueName(raw: string): string {
    const base = raw.trim().slice(0, 16) || 'Jogador';
    const taken = new Set([...this.players.values()].map((p) => p.name.toLowerCase()));
    if (!taken.has(base.toLowerCase())) return base;
    for (let n = 2; ; n++) {
      const name = `${base.slice(0, 13)} ${n}`;
      if (!taken.has(name.toLowerCase())) return name;
    }
  }

  /** Goes to the end of the list: the last to come back. */
  remember(gameId: string, keys: readonly string[]): void {
    const now = new Set(keys);
    this.seen.set(gameId, [...(this.seen.get(gameId) ?? []).filter((k) => !now.has(k)), ...now]);
  }

  /** From other nights. It arrives late, so what was played in the meantime stays at the end. */
  recall(before: Record<string, string[]>): void {
    for (const [gameId, keys] of Object.entries(before)) {
      const tonight = this.seen.get(gameId) ?? [];
      this.seen.set(gameId, keys);
      this.remember(gameId, tonight);
    }
  }

  removePlayer(playerId: string): void {
    const player = this.players.get(playerId);
    if (player) this.departed.set(playerId, player);
    for (const id of this.departed.keys()) {
      if (this.departed.size <= MAX_DEPARTED) break;
      this.departed.delete(id);
      this.locks.delete(id);
    }
    this.players.delete(playerId);
    this.stand(playerId);
    this.noteWhoIsHere();
  }

  isEmpty(): boolean {
    return !this.hostConnected && ![...this.players.values()].some((p) => p.connected);
  }

  /** After somebody goes away. */
  noteWhoIsHere(): void {
    this.emptySince = this.isEmpty() ? this.emptySince ?? Date.now() : null;
  }

  stopGame(): void {
    this.gameRunner?.destroy();
    this.gameRunner = null;
    this.round = 0;
    this.resetScores();
  }

  reconnectPlayer(playerId: string, socketId: string): Player | null {
    const player = this.players.get(playerId);
    if (!player) return null;
    player.connected = true;
    this.sit(playerId, socketId);
    return player;
  }

  reconnectHostSocket(socketId: string): void {
    this.hostConnected = true;
    this.sit(this.hostId, socketId);
  }

  disconnectHost(): void {
    this.hostConnected = false;
    this.noteWhoIsHere();
  }

  disconnectPlayer(socketId: string): Player | null {
    const playerId = this.getPlayerIdBySocket(socketId);
    if (!playerId) return null;
    const player = this.players.get(playerId);
    if (!player) return null; // host is in socketMap but not players — returns null, no broadcast
    player.connected = false;
    this.noteWhoIsHere();
    return player;
  }

  getPlayerIdBySocket(socketId: string): string | undefined {
    for (const [playerId, sid] of this.socketMap) {
      if (sid === socketId) return playerId;
    }
    return undefined;
  }

  getSocketId(playerId: string): string | undefined {
    return this.socketMap.get(playerId);
  }

  getPlayerList(): Player[] {
    return [...this.players.values()].sort((a, b) => a.joinedAt - b.joinedAt);
  }

  applyScores(scores: Record<string, number>): void {
    for (const [playerId, delta] of Object.entries(scores)) {
      const player = this.players.get(playerId);
      if (player) player.score += delta;
    }
  }

  resetScores(): void {
    for (const player of [...this.players.values(), ...this.departed.values()]) {
      player.score = 0;
    }
  }

  setPhase(phase: RoomPhase): void {
    this.phase = phase;
  }

  startGame(game: GameDefinition, runner: GameRunner, rounds?: number): void {
    this.currentGameId = game.info.id;
    this.currentGameName = game.info.name;
    this.totalRounds = rounds ?? game.info.totalRounds;
    this.round = 1;
    this.gameRunner = runner;
  }

  toPublicState(): RoomPublicState {
    return {
      code: this.code,
      phase: this.phase,
      players: this.getPlayerList(),
      hostId: this.hostId,
      hostConnected: this.hostConnected,
      currentGameId: this.currentGameId,
      currentGameName: this.currentGameName,
      round: this.round,
      totalRounds: this.totalRounds,
      records: this.records,
    };
  }
}
