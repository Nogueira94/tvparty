export type ProfileCategory = 'person' | 'place' | 'thing' | 'year';
export type ProfileSubPhase = 'guessing' | 'round_over';
export type ProfileGuessMode = 'unlimited' | 'one_per_tip' | 'limited';

export interface ProfilePublicState {
  category: ProfileCategory;
  currentClueIndex: number;
  revealedClues: string[];
  subPhase: ProfileSubPhase;
  roundWinnerId: string | null;
  roundWinnerName: string | null;
  roundWinnerClueIndex: number | null;
  roundAnswer: string | null;
  clueTimeLeftMs: number;
  subjectIndex: number;
  totalSubjects: number;
  guessMode: ProfileGuessMode;
  guessLimit: number;
  clueDurationMs: number;
  attempts: Record<string, number>;
}

export interface ProfilePrivateState {
  lastWrongGuess: string | null;
  wrongCount: number;
  hasGuessedCorrectly: boolean;
  hasGuessedThisTip: boolean;
  guessesRemaining: number | null;
}

export const CATEGORY_LABELS: Record<ProfileCategory, string> = {
  person: 'Pessoa',
  place: 'Lugar',
  thing: 'Coisa',
  year: 'Ano',
};
