// Mirror of the server-side QuizPublicState / QuizPrivateState
// (kept in sync manually — could be shared via packages/shared in the future)

export interface QuizPublicState {
  question: { id: string; text: string; options: string[] } | null;
  questionIndex: number;
  totalQuestions: number;
  answeredCount: number;
  answeredIds: string[];
  totalPlayers: number;
  timeLeftMs: number;
  totalTimeMs: number;
  phase: 'answering' | 'revealing';
  revealData?: {
    correctIndex: number;
    answers: { playerId: string; optionIndex: number; correct: boolean; points: number }[];
  };
}

export interface QuizPrivateState {
  myAnswer: number | null;
  myPoints: number;
  answered: boolean;
}
