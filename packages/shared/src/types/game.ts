import type { Player } from './player.js';
import type { DrawingPayload, GalleryItem } from '../drawing.js';

// What kind of mobile controller to show during a game phase
export type MobileControllerType =
  | 'choice'   // MOB-04 — big buttons for multiple options
  | 'text'     // MOB-05 — text input + send
  | 'draw'     // MOB-06 — canvas drawing
  | 'vote'     // MOB-07 — voting on options/players
  | 'button'   // single large action button (Ninja Reflex)
  | 'waiting'  // show waiting state (not your turn / already answered)
  | 'custom';  // game-specific — component decides from publicState

export type TVViewType =
  | 'question'    // show question + options
  | 'drawing'     // show drawing canvas submissions
  | 'voting'      // show voting options
  | 'reveal'      // reveal answers
  | 'waiting'     // waiting for players to act
  | 'custom';     // game handles its own view

export interface GameInfo {
  id: string;
  name: string;
  description: string;
  emoji: string;
  minPlayers: number;
  maxPlayers: number;
  estimatedMinutes: number;
  totalRounds: number;
  tags: string[];
  roundOptions?: number[]; // selectable round counts shown in library UI
  evenPlayers?: boolean;   // played in pairs: refuses to start with an odd number
  playerCounts?: number[]; // only these numbers of players, when it is not a plain range
}

/** A question, a word or a profile that was played, and how many got it right. Games that have no right answer leave both at 0. */
export interface PlayedItem { key: string; answers: number; hits: number }

/** A little trophy at the end, besides who won. */
export interface Award { title: string; detail: string; ids: string[] }

// Core game engine interface — every game implements this
export interface GameDefinition<
  TState = unknown,
  TAction = unknown,
  TPublicState = unknown,
  TPrivateState = unknown
> {
  info: GameInfo;

  // Create initial game state from the player list and selected round count
  // `seen`: what this TV has already played, the oldest first, for the games that have content
  initialize(players: Player[], rounds: number, settings?: Record<string, unknown>, seen?: readonly string[]): TState;

  // Handle a player action; returns next state (pure-ish, server validates)
  handleAction(
    state: TState,
    playerId: string,
    action: TAction
  ): TState;

  // True when the current phase/round is over
  isPhaseOver(state: TState): boolean;

  // Advance to next round/phase; returns new state
  nextPhase(state: TState): TState;

  // True when the whole game is over
  isGameOver(state: TState): boolean;

  // Score deltas for this phase (added to player.score on server)
  getPhaseScores(state: TState): Record<string, number>;

  // Public state broadcasted to all (TV + all players)
  getPublicState(state: TState): TPublicState;

  // Private state sent only to a specific player (secrets, role, etc.)
  getPrivateState(state: TState, playerId: string): TPrivateState;

  // Which TV view to render
  getTVView(state: TState): TVViewType;

  // Which mobile controller a player should see
  getMobileController(state: TState, playerId: string): MobileControllerType;

  // Optional: why these players cannot start with these settings, or null
  refuse?(players: number, settings: Record<string, unknown>): string | null;

  // Optional live drawing. It has its own channel because the public state goes whole to everybody on every change.
  // `count` is how many operations the game has now; `full` means it will take no more
  draw?(state: TState, playerId: string, payload: unknown): { state: TState; ok: boolean; count: number; full?: boolean };
  getDrawing?(state: TState): (DrawingPayload & { by: string }) | null;
  getGallery?(state: TState): GalleryItem[];

  // Optional: told whenever players drop or come back, so a game does not wait on absent phones
  setActivePlayers?(state: TState, activeIds: string[]): TState;

  // Optional: advance internal sub-phases based on elapsed time (called every `pollMs`, 500 when absent)
  tick?(state: TState): TState;
  pollMs?: number;

  // Optional: what is being played right now. Asked on every change; the last answer for each key is the one that counts
  getPlayed?(state: TState): PlayedItem[];

  // Optional, when the game is over: trophies, and a number to beat for the rest of the night
  getAwards?(state: TState): Award[];
  getRecord?(state: TState): number | null;
}
