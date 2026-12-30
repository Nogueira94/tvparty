import type { TeamScores } from '../theme/teams.ts';

export interface Guess { id: string; value: number; points: number }

export interface HotOrColdPublicState {
  subPhase: 'teams' | 'clue' | 'guess' | 'reveal';
  mode: 'individual' | 'group';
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

export interface HotOrColdPrivateState {
  target: number | null; // only for whoever gives the clue
  canSwap: boolean;
  myGuess: number | null;
  done: boolean;
}
