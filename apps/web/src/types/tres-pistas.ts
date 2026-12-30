import type { TeamIndex } from '../theme/teams.ts';

export type { TeamIndex };
export type TresPistasMode = 'grupo' | 'individual';

export type TresPistasSubPhase =
  | 'times'     // who plays with whom
  | 'preparar'  // the pair takes its places; the word is not out yet
  | 'valendo'   // words against the clock
  | 'fim_vez';  // what they got

export interface PlayedWord {
  word: string;
  result: 'certo' | 'pulou' | 'tempo';
  points: number;
}

export interface TresPistasPublicState {
  subPhase: TresPistasSubPhase;
  mode: TresPistasMode;
  turn: number; // from 0
  totalTurns: number;
  teams: [{ ids: string[]; score: number }, { ids: string[]; score: number }] | null; // group only
  scores: Record<string, number> | null; // individual only
  pairs: [giverId: string, guesserId: string][] | null; // individual only: who plays when
  turnTeam: TeamIndex | null;
  giverId: string | null;
  giverName: string | null;
  guesserId: string | null;
  guesserName: string | null;
  judgeId: string | null;  // holds the buttons: the giver, or somebody else while their phone is out
  word: string | null;     // only while it counts. The guesser's phone never draws it
  wordNo: number;          // tells a late or double tap from a new one
  wordMs: number;          // how long this word has been out
  goal: number;            // words to get
  right: number;
  skipsLeft: number;
  totalSkips: number;
  turnMs: number;
  log: PlayedWord[];       // this turn
  bonus: number;           // for the seconds left when the goal was met
  turnPoints: number;
  canUndo: boolean;
  canSwap: boolean;
  skipped: boolean;        // nobody was there to give clues
  timeLeftMs: number;
  totalTimeMs: number;
}

export interface TresPistasPrivateState {
  team: TeamIndex | null;
  part: 'mestre' | 'cadeira' | 'juiz' | 'time' | 'rival' | 'plateia' | null;
}

export { TEAMS } from '../theme/teams.ts';

/** Mirrors the server: a word is worth 300 when it comes out and settles at 100 after FADE_MS. */
export const FADE_MS = 15_000;
export const worth = (ms: number) => Math.round((300 - 200 * Math.min(1, Math.max(0, ms) / FADE_MS)) / 10) * 10;
