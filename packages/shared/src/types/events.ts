import type { AvatarId, Player } from './player.js';
import type { RoomPhase, RoomPublicState } from './room.js';
import type { DrawingPayload, GalleryItem } from '../drawing.js';
import type { Award, GameInfo, MobileControllerType, TVViewType } from './game.js';

// ─── Client → Server ─────────────────────────────────────────────────────────

export interface ClientToServerEvents {
  // Host creates a new room
  'room:create': (
    payload: { hostName: string; hostAvatarId: AvatarId; tvId?: string },
    callback: (res: RoomCreateResponse) => void
  ) => void;

  // Player joins an existing room. `seat` is the one this phone already had here: one phone, one person
  'room:join': (
    payload: { code: string; name: string; avatarId: AvatarId; seat?: { playerId: string; secret: string } },
    callback: (res: RoomJoinResponse) => void
  ) => void;

  // Back to the same seat. The ids are public, so it takes the secret that came with the seat
  'room:reconnect': (
    payload: { code: string; playerId: string; secret: string },
    callback: (res: RoomReconnectResponse) => void
  ) => void;

  // Is this connection alive, and does it still have a seat? A phone asks when it wakes up
  'room:here': (
    callback: (res: GenericResponse) => void
  ) => void;

  // Leave. The phone may come back to what it had. From the TV this closes the room for everyone
  'room:leave': (
    callback: (res: GenericResponse) => void
  ) => void;

  // Host selects a game from the library
  'host:select-game': (
    payload: { gameId: string },
    callback: (res: GenericResponse) => void
  ) => void;

  // Host starts the game (from library screen)
  'host:start-game': (
    payload: { rounds?: number; settings?: GameSettings },
    callback: (res: GenericResponse) => void
  ) => void;

  // Host cancels an active play session and returns to library
  'host:cancel-game': (
    callback: (res: GenericResponse) => void
  ) => void;

  // Host advances to next round / continues
  'host:next': (
    callback: (res: GenericResponse) => void
  ) => void;

  // Player action during a game
  'game:action': (
    payload: { type: string; data: unknown },
    callback: (res: GenericResponse) => void
  ) => void;

  // New pieces of the drawing. `count`: how many the server has, so the phone knows where to go on
  'game:draw': (
    payload: DrawingPayload,
    callback: (res: DrawResponse) => void
  ) => void;
}

// ─── Server → Client ─────────────────────────────────────────────────────────

export interface ServerToClientEvents {
  // Full room state sync (on join / reconnect)
  'room:sync': (payload: RoomSyncPayload) => void;

  // A player joined
  'room:player-joined': (payload: { player: Player }) => void;

  // A player disconnected
  'room:player-disconnected': (payload: { playerId: string }) => void;

  // A player reconnected
  'room:player-reconnected': (payload: { player: Player }) => void;

  // A player left for good
  'room:player-left': (payload: { playerId: string }) => void;

  // The TV dropped or came back
  'room:host-status': (payload: { connected: boolean }) => void;

  // The TV closed the room
  'room:closed': () => void;

  // This phone opened the room again in another tab, and the seat is there now
  'room:moved': () => void;

  // Room phase changed (e.g. waiting → library → countdown → playing)
  'room:phase-changed': (payload: RoomPhaseChangedPayload) => void;

  // Countdown tick
  'game:countdown': (payload: { seconds: number; gameId: string; gameName: string }) => void;

  // Public game state update (broadcasted to everyone)
  'game:state': (payload: GameStatePayload) => void;

  // Private state update (sent only to the target player)
  'game:private': (payload: GamePrivatePayload) => void;

  // Pieces of the drawing, only for the TV and, when they come back, for who is drawing
  'game:draw': (payload: DrawingPayload) => void;

  // Every drawing of the game, only for the TV
  'game:gallery': (payload: { items: GalleryItem[] }) => void;

  // Phase ended — show results
  'game:phase-results': (payload: GamePhaseResultsPayload) => void;

  // Game over — show final ranking
  'game:over': (payload: GameOverPayload) => void;

  // Generic error
  'error': (payload: { code: string; message: string }) => void;
}

// ─── Game settings ────────────────────────────────────────────────────────────

export interface GameSettings {
  profileGuessMode?: 'unlimited' | 'one_per_tip' | 'limited';
  profileGuessLimit?: number; // used when profileGuessMode === 'limited' (default 5)
  quizTimeLimitMs?: number;  // ms per question (default 20_000)
  cluesMode?: 'group' | 'individual'; // Three Clues: two teams (default) or everybody for themselves
  cluesWords?: number;      // words to get per turn: 5, 10 (default) or 15
  cluesTurnMs?: number;     // ms per turn: 45_000, 60_000 (default) or 90_000
  cluesSkips?: number;      // skips per turn: 1, 3 (default) or 5
  napkinDrawMode?: 'individual' | 'group'; // everybody for themselves (default) or two teams
  napkinDrawTurnMs?: number; // ms to draw: 60_000, 90_000 (default) or 120_000
  napkinDrawCategory?: string; // one category id; all mixed when absent
  hotOrColdMode?: 'individual' | 'group'; // Hot or Cold
  hotOrColdGuessMs?: number;    // ms to guess: 20_000, 30_000 (default) or 45_000
  lastCallMode?: 'individual' | 'group';
  lastCallLives?: number;    // 2, 3 (default) or 5
  orderUpMode?: 'together' | 'rivals'; // Order Up: one bar (default) or two
  orderUpPace?: 'calm' | 'normal' | 'fire';
  powderKegTeams?: 'pairs' | 'trios'; // Powder Keg: when absent, trios only with more than 6 people
  powderKegFuseMs?: number;  // 120_000, 180_000 (default) or 240_000
  stopAnswerMs?: number;     // Stop: 20_000, 30_000 (default), 45_000 or 60_000
  villageDebateMs?: number;   // ms per debate: 60_000, 120_000 (default) or 180_000
}

// ─── Callback response shapes ─────────────────────────────────────────────────

export interface GenericResponse {
  ok: boolean;
  error?: string;
}

export interface DrawResponse extends GenericResponse {
  count: number; // -1: nobody is drawing here right now
  full?: boolean; // the paper takes no more
}

export interface RoomCreateResponse extends GenericResponse {
  code?: string;
  playerId?: string;
  room?: RoomPublicState;
}

export interface RoomJoinResponse extends GenericResponse {
  playerId?: string;
  room?: RoomPublicState;
}

export interface RoomReconnectResponse extends GenericResponse {
  room?: RoomPublicState;
}

// ─── Event payload shapes ─────────────────────────────────────────────────────

export interface RoomSyncPayload {
  room: RoomPublicState;
  myPlayerId: string;
  availableGames: GameInfo[];
  lanIp: string | null; // only for a TV that opened localhost, so the QR code works
  secret?: string;      // opens this seat again. Comes once, when the seat is taken, and only to who took it
}

export interface RoomPhaseChangedPayload {
  phase: RoomPhase;
  room: RoomPublicState;
}

export interface GameStatePayload {
  gameId: string;
  round: number;
  totalRounds: number;
  tvView: TVViewType;
  mobileController: MobileControllerType;
  publicState: unknown;
  timeLeftMs: number | null;
  participants: string[]; // player ids in this game; anyone else is watching
}

export interface GamePrivatePayload {
  gameId: string;
  privateState: unknown;
}

export interface GamePhaseResultsPayload {
  gameId: string;
  round: number;
  phaseScores: Record<string, number>; // delta points this round
  players: Player[];                   // updated with accumulated score
  publicState: unknown;                // final state of this round
}

export interface GameOverPayload {
  gameId: string;
  players: Player[]; // sorted by score desc
  publicState: unknown;
  awards?: Award[];
  record?: { value: number; previous: number | null }; // the best of the night before this game
}
