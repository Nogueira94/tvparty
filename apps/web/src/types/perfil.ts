export type PerfilCategory = 'pessoa' | 'lugar' | 'coisa' | 'ano';
export type PerfilSubPhase = 'guessing' | 'round_over';
export type PerfilGuessMode = 'unlimited' | 'one_per_tip' | 'limited';

export interface PerfilPublicState {
  category: PerfilCategory;
  currentClueIndex: number;
  revealedClues: string[];
  subPhase: PerfilSubPhase;
  roundWinnerId: string | null;
  roundWinnerName: string | null;
  roundWinnerClueIndex: number | null;
  roundAnswer: string | null;
  clueTimeLeftMs: number;
  subjectIndex: number;
  totalSubjects: number;
  guessMode: PerfilGuessMode;
  guessLimit: number;
  clueDurationMs: number;
  attempts: Record<string, number>;
}

export interface PerfilPrivateState {
  lastWrongGuess: string | null;
  wrongCount: number;
  hasGuessedCorrectly: boolean;
  hasGuessedThisTip: boolean;
  guessesRemaining: number | null;
}

export const CATEGORY_LABELS: Record<PerfilCategory, string> = {
  pessoa: 'Pessoa',
  lugar: 'Lugar',
  coisa: 'Coisa',
  ano: 'Ano',
};
