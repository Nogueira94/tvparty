import { randomUUID } from 'node:crypto';
import { report } from '../log.js';
import type { Server } from 'socket.io';
import type {
  ClientToServerEvents,
  DrawResponse,
  ServerToClientEvents,
  GameDefinition,
  GameStatePayload,
  GamePhaseResultsPayload,
  GameOverPayload,
  PlayedItem,
  Player,
} from '@tv-party-games/shared';
import type { ContentStore, MatchRecord } from '../content/store.js';
import type { Room } from './room.js';

type IO = Server<ClientToServerEvents, ServerToClientEvents>;

const COUNTDOWN_SECONDS = 3;
const GO_HOLD_MS = 700;
const POLL_MS = 500;

/** The options come from the TV: only short and simple ones are worth writing down. */
function tidy(settings: Record<string, unknown>): MatchRecord['settings'] {
  const fit = Object.entries(settings).filter(([k, v]) => k.length <= 40 && (typeof v === 'number' || typeof v === 'boolean' || (typeof v === 'string' && v.length <= 40)));
  return Object.fromEntries(fit.slice(0, 12)) as MatchRecord['settings'];
}

export class GameRunner {
  private state: unknown = null;
  private started = false;
  private destroyed = false;
  private timer: NodeJS.Timeout | null = null;
  private participants: string[] = [];
  private secondsLeft = COUNTDOWN_SECONDS;
  private lastResults: GamePhaseResultsPayload | null = null;
  private lastOver: GameOverPayload | null = null;
  private played = new Map<string, PlayedItem>();
  private startedAt = new Date();
  private written = false;

  constructor(
    private readonly game: GameDefinition,
    private readonly room: Room,
    private readonly io: IO,
    private readonly settings: Record<string, unknown> = {},
    private readonly store: ContentStore | null = null
  ) {}

  start(): void {
    this.participants = this.room.getPlayerList().filter((p) => p.connected).map((p) => p.id);
    this.room.setPhase('countdown');
    this.guard(() => this.countdownTick());
  }

  handleAction(playerId: string, type: string, data: unknown): boolean {
    if (this.room.phase !== 'playing' || !this.started) return false;
    if (!this.participants.includes(playerId)) return false;

    let next: unknown;
    try {
      next = this.game.handleAction(this.state, playerId, { type, data: data ?? {} });
    } catch (e) {
      // Nothing has changed yet: this message is lost, and the match goes on
      report(`${this.game.info.id} did not understand "${type.slice(0, 40)}"`, e);
      return false;
    }
    this.guard(() => {
      this.update(next);
      this.broadcastPublicState();
      this.broadcastPrivateStates();
      if (this.game.isPhaseOver(this.state)) this.endPhase();
    });
    return true;
  }

  /** Pieces of a drawing: checked by the game and passed on to the TV alone. */
  handleDraw(playerId: string, payload: unknown): DrawResponse | null {
    if (this.room.phase !== 'playing' || !this.started || !this.participants.includes(playerId)) return null;
    const before = this.game.getDrawing?.(this.state);
    const res = this.game.draw?.(this.state, playerId, payload);
    if (!before || !res) return null;
    this.state = res.state;
    if (res.count > before.ops.length) {
      const ops = this.game.getDrawing!(this.state)!.ops.slice(before.ops.length);
      this.toHost()?.emit('game:draw', { turn: before.turn, from: before.ops.length, ops });
    }
    return { ok: res.ok, count: res.count, ...(res.full ? { full: true } : {}) };
  }

  /** A phone dropped or came back. */
  playersChanged(): void {
    if (!this.started || this.room.phase !== 'playing' || !this.game.setActivePlayers) return;
    const active = this.getParticipants().filter((p) => p.connected).map((p) => p.id);
    this.guard(() => {
      this.update(this.game.setActivePlayers!(this.state, active));
      this.broadcastPublicState();
      if (this.game.isPhaseOver(this.state)) this.endPhase();
    });
  }

  advance(): boolean {
    if (this.room.phase !== 'phase_results') return false;
    this.guard(() => {
      if (this.game.isGameOver(this.state)) {
        this.endGame();
      } else {
        this.update(this.game.nextPhase(this.state));
        this.room.round++;
        this.beginPhase();
      }
    });
    return true;
  }

  /**
   * What only this player knows, ahead of any other news after a reconnection. The public state is what
   * puts a screen up, and that screen starts from the private one: a guess, or a drawing half done.
   */
  sendOwn(socketId: string, playerId: string): void {
    if (this.room.phase === 'playing') this.sendPrivate(playerId);
    const drawing = this.started ? this.game.getDrawing?.(this.state) : null;
    if (drawing && (playerId === this.room.hostId || playerId === drawing.by)) {
      this.io.to(socketId).emit('game:draw', { turn: drawing.turn, from: 0, ops: drawing.ops });
    }
  }

  /** Bring one socket up to date without disturbing anybody else. */
  syncTo(socketId: string, playerId: string): void {
    const to = this.io.to(socketId);
    switch (this.room.phase) {
      case 'countdown':
        to.emit('game:countdown', this.countdownPayload());
        break;
      case 'playing':
        to.emit('game:state', this.statePayload());
        this.sendPrivate(playerId);
        break;
      case 'phase_results':
        if (this.lastResults) to.emit('game:phase-results', this.lastResults);
        break;
      case 'game_over':
        if (playerId === this.room.hostId) this.sendGallery();
        if (this.lastOver) to.emit('game:over', this.lastOver);
        break;
    }
  }

  destroy(): void {
    this.destroyed = true;
    this.clearTimer();
    try { this.writeDown(false); } catch (e) { report(`${this.game.info.id} was not written down`, e); }
  }

  // ─── Internals ──────────────────────────────────────────────────────────────

  /**
   * A mistake in one game ends that match and no other. The table goes back to the menu with the game still
   * chosen, so one press starts it again.
   */
  private guard(step: () => void): void {
    try {
      step();
    } catch (e) {
      report(`${this.game.info.id} ended in the middle`, e);
      if (this.destroyed) return;
      this.room.stopGame();
      this.room.setPhase('library');
      this.io.to(this.room.code).emit('room:phase-changed', { phase: 'library', room: this.room.toPublicState() });
      this.toHost()?.emit('error', { code: 'game-failed', message: 'Opa, este jogo travou! Já dá para começar de novo.' });
    }
  }

  private update(next: unknown): void {
    this.state = next;
    for (const item of this.game.getPlayed?.(next) ?? []) this.played.set(item.key, item);
  }

  /** What this TV has now played, so it does not come back tonight; and the statistics, in the background. */
  private writeDown(finished: boolean): void {
    if (this.written || !this.started) return;
    this.written = true;
    const { id } = this.game.info;
    this.room.remember(id, [...this.played.keys()]);
    if (this.room.notes.take()) this.store?.record({
      id: randomUUID(), tv: this.room.tvId, game: id, players: this.participants.length, rounds: this.room.totalRounds, settings: tidy(this.settings),
      startedAt: this.startedAt.toISOString(), endedAt: new Date().toISOString(), finished, played: [...this.played.values()],
    });
  }

  private getParticipants(): Player[] {
    return this.room.getPlayerList().filter((p) => this.participants.includes(p.id));
  }

  private countdownPayload() {
    return {
      seconds: this.secondsLeft,
      gameId: this.game.info.id,
      gameName: this.game.info.name,
    };
  }

  private countdownTick(): void {
    this.io.to(this.room.code).emit('game:countdown', this.countdownPayload());
    if (this.secondsLeft <= 0) {
      this.timer = setTimeout(() => this.guard(() => this.beginGame()), GO_HOLD_MS);
      return;
    }
    this.timer = setTimeout(() => {
      this.secondsLeft--;
      this.guard(() => this.countdownTick());
    }, 1000);
  }

  // State is created only now, so the countdown never eats into the first timer
  private beginGame(): void {
    this.startedAt = new Date();
    this.update(this.game.initialize(this.getParticipants(), this.room.totalRounds, this.settings, this.room.seen.get(this.game.info.id)));
    this.started = true;
    this.beginPhase();
  }

  private beginPhase(): void {
    this.lastResults = null;
    this.room.setPhase('playing');
    this.broadcastPublicState();
    this.broadcastPrivateStates();
    this.schedulePoll();
    this.playersChanged();
  }

  private schedulePoll(): void {
    this.clearTimer();
    this.timer = setTimeout(() => this.guard(() => this.poll()), this.game.pollMs ?? POLL_MS);
  }

  private poll(): void {
    if (this.destroyed || this.room.phase !== 'playing') return;

    if (this.game.tick) {
      const next = this.game.tick(this.state);
      if (next !== this.state) {
        this.update(next);
        this.broadcastPublicState();
        this.broadcastPrivateStates();
      }
    }
    if (this.game.isPhaseOver(this.state)) this.endPhase();
    else this.schedulePoll();
  }

  private endPhase(): void {
    this.clearTimer();
    const scores = this.game.getPhaseScores(this.state);
    this.room.applyScores(scores);
    this.room.setPhase('phase_results');

    this.lastResults = {
      gameId: this.game.info.id,
      round: this.room.round,
      phaseScores: scores,
      players: this.getParticipants(),
      publicState: this.game.getPublicState(this.state),
    };
    this.io.to(this.room.code).emit('game:phase-results', this.lastResults);
  }

  private endGame(): void {
    this.room.setPhase('game_over');
    this.writeDown(true);
    const players = this.getParticipants().sort((a, b) => b.score - a.score);
    const top = players[0]?.score ?? 0;
    if (top > 0) for (const p of players) if (p.score === top) p.wins++;

    this.lastOver = {
      gameId: this.game.info.id,
      players,
      publicState: this.game.getPublicState(this.state),
    };
    const awards = this.game.getAwards?.(this.state);
    if (awards?.length) this.lastOver.awards = awards;
    const value = this.game.getRecord?.(this.state);
    if (typeof value === 'number') {
      const { id } = this.game.info, previous = this.room.records[id] ?? null;
      this.lastOver.record = { value, previous };
      this.room.records = { ...this.room.records, [id]: Math.max(value, previous ?? 0) };
    }
    this.sendGallery();
    this.io.to(this.room.code).emit('game:over', this.lastOver);
  }

  private toHost() {
    const id = this.room.getSocketId(this.room.hostId);
    return id ? this.io.to(id) : null;
  }

  private sendGallery(): void {
    const items = this.game.getGallery?.(this.state);
    if (items) this.toHost()?.emit('game:gallery', { items });
  }

  private statePayload(): GameStatePayload {
    const first = this.participants[0];
    return {
      gameId: this.game.info.id,
      round: this.room.round,
      totalRounds: this.room.totalRounds,
      tvView: this.game.getTVView(this.state),
      mobileController: first ? this.game.getMobileController(this.state, first) : 'waiting',
      publicState: this.game.getPublicState(this.state),
      timeLeftMs: null,
      participants: this.participants,
    };
  }

  private broadcastPublicState(): void {
    this.io.to(this.room.code).emit('game:state', this.statePayload());
  }

  private broadcastPrivateStates(): void {
    for (const id of this.participants) this.sendPrivate(id);
  }

  private sendPrivate(playerId: string): void {
    const socketId = this.room.getSocketId(playerId);
    if (!socketId || !this.participants.includes(playerId)) return;
    this.io.to(socketId).emit('game:private', {
      gameId: this.game.info.id,
      privateState: this.game.getPrivateState(this.state, playerId),
    });
  }

  private clearTimer(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }
}
