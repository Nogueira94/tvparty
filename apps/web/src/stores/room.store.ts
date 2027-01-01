import { create } from 'zustand';
import type {
  Player,
  RoomPublicState,
  GameInfo,
  GameStatePayload,
  GamePhaseResultsPayload,
  GameOverPayload,
  DrawOp,
  DrawingPayload,
  GalleryItem,
} from '@tv-party-games/shared';

export type ConnectionStatus = 'disconnected' | 'connecting' | 'connected' | 'error';

export interface RoomStore {
  // Connection
  connectionStatus: ConnectionStatus;
  setConnectionStatus: (s: ConnectionStatus) => void;

  // Identity
  myPlayerId: string | null;
  setMyPlayerId: (id: string) => void;

  // Room
  room: RoomPublicState | null;
  setRoom: (room: RoomPublicState) => void;
  updatePlayers: (players: Player[]) => void;
  lanIp: string | null;

  // Games catalog
  availableGames: GameInfo[];
  setAvailableGames: (games: GameInfo[]) => void;

  // Selected game (before start)
  selectedGameId: string | null;
  setSelectedGameId: (id: string | null) => void;

  // Active game state
  gameState: GameStatePayload | null;
  stateReceivedAt: number; // performance.now() when gameState arrived
  setGameState: (s: GameStatePayload | null) => void;

  // Private state (only for this player)
  privateState: unknown;
  setPrivateState: (s: unknown) => void;

  // Phase results
  phaseResults: GamePhaseResultsPayload | null;
  setPhaseResults: (r: GamePhaseResultsPayload | null) => void;

  // Game over
  gameOver: GameOverPayload | null;
  setGameOver: (r: GameOverPayload | null) => void;

  // Live drawing: every operation of the turn, on the TV and on the phone that draws
  drawing: { turn: number; ops: DrawOp[] } | null;
  addDrawing: (d: DrawingPayload) => void;
  gallery: GalleryItem[]; // TV only, when the game is over
  galleryOpen: boolean;
  setGalleryOpen: (open: boolean) => void;

  // Countdown
  countdown: number | null;
  setCountdown: (n: number | null) => void;

  // True while we try to get back into a room after a refresh
  restoring: boolean;
  // Phone only: the same person is now in another tab
  moved: boolean;

  // TV only: open the game picker as soon as the lobby shows
  pickerOpen: boolean;
  setPickerOpen: (open: boolean) => void;
  confirm: 'game' | 'room' | null; // 'are you sure?' on the TV
  setConfirm: (confirm: 'game' | 'room' | null) => void;

  // Error
  error: string | null;
  setError: (e: string | null) => void;

  // Reset
  reset: () => void;
}

export const useRoomStore = create<RoomStore>((set) => ({
  connectionStatus: 'disconnected',
  setConnectionStatus: (s) => set({ connectionStatus: s }),

  myPlayerId: null,
  setMyPlayerId: (id) => set({ myPlayerId: id }),

  room: null,
  setRoom: (room) => set({ room }),
  // Merge, don't replace: game payloads only list the people playing
  updatePlayers: (players) =>
    set((state) => state.room
      ? { room: { ...state.room, players: state.room.players.map((p) => players.find((n) => n.id === p.id) ?? p) } }
      : {}),
  lanIp: null,

  availableGames: [],
  setAvailableGames: (games) => set({ availableGames: games }),

  selectedGameId: null,
  setSelectedGameId: (id) => set({ selectedGameId: id }),

  gameState: null,
  stateReceivedAt: 0,
  setGameState: (s) => set({ gameState: s, stateReceivedAt: performance.now() }),

  privateState: null,
  setPrivateState: (s) => set({ privateState: s }),

  phaseResults: null,
  setPhaseResults: (r) => set({ phaseResults: r }),

  gameOver: null,
  setGameOver: (r) => set({ gameOver: r }),

  drawing: null,
  addDrawing: ({ turn, from, ops }) =>
    set(({ drawing }) => {
      const have = drawing?.turn === turn ? drawing.ops : [];
      if (from === have.length) return { drawing: { turn, ops: [...have, ...ops] } };
      // The whole list again, after a reconnection. A phone may be ahead of it: then its own is better
      return from === 0 && ops.length > have.length ? { drawing: { turn, ops } } : {};
    }),
  gallery: [],
  galleryOpen: false,
  setGalleryOpen: (open) => set({ galleryOpen: open }),

  countdown: null,
  setCountdown: (n) => set({ countdown: n }),

  restoring: false,
  moved: false,
  pickerOpen: false,
  setPickerOpen: (open) => set({ pickerOpen: open }),
  confirm: null,
  setConfirm: (confirm) => set({ confirm }),

  error: null,
  setError: (e) => set({ error: e }),

  reset: () =>
    set({
      room: null,
      myPlayerId: null,
      gameState: null,
      privateState: null,
      phaseResults: null,
      gameOver: null,
      countdown: null,
      drawing: null,
      gallery: [],
      galleryOpen: false,
      error: null,
      selectedGameId: null,
      pickerOpen: false,
      moved: false,
    }),
}));

// Derived selectors
export const selectMe = (state: RoomStore): Player | undefined =>
  state.room?.players.find((p) => p.id === state.myPlayerId);

export const selectIsHost = (state: RoomStore): boolean =>
  !!(state.myPlayerId && state.room?.hostId === state.myPlayerId);
