export type PegColor = 0 | 1 | 2 | 3 | 4 | 5;
export type PegCode = [PegColor, PegColor, PegColor, PegColor];

export interface GuessResult {
  attempt: number;
  guess: PegCode | null; // null = nobody answered in time
  exact: number;
  partial: number;
  submittedBy: string | null;
}

export interface MegaSenhaPublicState {
  guesses: GuessResult[];
  currentAttempt: number;
  maxAttempts: number;
  roundPhase: 'guessing' | 'revealing';
  submittedCount: number;
  won: boolean;
  timeLeftMs: number;
  totalTimeMs: number;
  secretCode: PegCode | null;
}

export interface MegaSenhaPrivateState {
  mySubmission: PegCode | null;
}
