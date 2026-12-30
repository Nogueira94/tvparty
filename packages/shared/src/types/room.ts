import type { Player } from './player.js';

export type RoomPhase =
  | 'waiting'       // lobby — waiting for players
  | 'library'       // host browsing game library
  | 'countdown'     // 3-2-1 before game starts
  | 'playing'       // game in progress
  | 'phase_results' // round/phase over, showing results
  | 'game_over'     // final ranking shown
  | 'ended';        // session closed

export interface RoomPublicState {
  code: string;
  phase: RoomPhase;
  players: Player[];
  hostId: string;
  hostConnected: boolean;
  currentGameId: string | null;
  currentGameName: string | null;
  round: number;
  totalRounds: number;
  records: Record<string, number>; // best result of the night, by game
}
