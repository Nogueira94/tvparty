import type { TeamScores } from '../theme/teams.ts';

export interface Guess { id: string; value: number; points: number }

export interface TaQuentePublicState {
  subPhase: 'times' | 'dica' | 'palpite' | 'revelacao';
  mode: 'individual' | 'grupo';
  turn: number; // from 0
  totalTurns: number;
  teams: TeamScores | null; // group only
  giverId: string | null;
  giverName: string | null;
  cold: string;
  hot: string;
  clue: string | null;
  doneIds: string[];
  guessers: number;
  target: number | null;   // only in the reveal
  guesses: Guess[] | null; // only in the reveal, coldest first
  giverPoints: number;
  teamPoints: [number, number] | null;
  skipped: boolean;
  timeLeftMs: number;
  totalTimeMs: number;
}

export interface TaQuentePrivateState {
  target: number | null; // only for whoever gives the clue
  canSwap: boolean;
  myGuess: number | null;
  done: boolean;
}
