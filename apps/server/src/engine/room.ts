import { v4 as uuidv4 } from 'uuid';
import type {
  Player,
  AvatarId,
  RoomPhase,
  RoomPublicState,
} from '@tv-party-games/shared';
import type { GameDefinition } from '@tv-party-games/shared';
import type { GameRunner } from './game-runner.js';

export interface RoomOptions {
  code: string;
  hostSocketId: string;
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

  // Map playerId → socketId for broadcasting private state
  private socketMap: Map<string, string> = new Map();

  constructor(options: RoomOptions) {
    this.code = options.code;
    this.hostId = uuidv4();
    // TV host tracked in socketMap only — NOT added to players Map
    this.socketMap.set(this.hostId, options.hostSocketId);
  }

  addPlayer(name: string, avatarId: AvatarId, socketId: string): Player {
    const player: Player = {
      id: uuidv4(),
      name: this.uniqueName(name),
      avatarId,
      score: 0,
      wins: 0,
      connected: true,
      isHost: false,
      joinedAt: Date.now(),
    };
    this.players.set(player.id, player);
    this.socketMap.set(player.id, socketId);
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

  removePlayer(playerId: string): void {
    this.players.delete(playerId);
    this.socketMap.delete(playerId);
  }

  isEmpty(): boolean {
    return !this.hostConnected && ![...this.players.values()].some((p) => p.connected);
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
    this.socketMap.set(playerId, socketId);
    return player;
  }

  reconnectHostSocket(socketId: string): void {
    this.hostConnected = true;
    this.socketMap.set(this.hostId, socketId);
  }

  disconnectPlayer(socketId: string): Player | null {
    const playerId = this.getPlayerIdBySocket(socketId);
    if (!playerId) return null;
    const player = this.players.get(playerId);
    if (!player) return null; // host is in socketMap but not players — returns null, no broadcast
    player.connected = false;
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
    for (const player of this.players.values()) {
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
