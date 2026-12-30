export type DetectiveRole = 'detective' | 'culprit' | 'witness';

export type DetectiveSubPhase =
  | 'assignment'
  | 'investigation'
  | 'answer'
  | 'accusation'
  | 'reveal';

export interface QAEntry {
  suspectId: string;
  suspectName: string;
  question: string;
  answer: 'yes' | 'no' | null;
}

export interface RevealEntry {
  playerId: string;
  playerName: string;
  role: DetectiveRole;
}

export interface DetectivePublicState {
  subPhase: DetectiveSubPhase;
  detectiveId: string | null;
  detectiveName: string | null;
  currentSuspectId: string | null;
  currentSuspectName: string | null;
  currentQuestion: string | null;
  qaLog: QAEntry[];
  accusedId: string | null;
  accusedName: string | null;
  culpritId: string | null;
  detectiveCorrect: boolean | null;
  revealData: RevealEntry[] | null;
  timeLeftMs: number;
  totalTimeMs: number;
  roundsLeft: number;
  totalRounds: number;
}

export interface DetectivePrivateState {
  myRole: DetectiveRole | null;
  isMyTurnToAct: boolean;
  isMyTurnToAnswer: boolean;
}

export const ROLE_LABELS: Record<DetectiveRole, string> = {
  detective: 'Detetive',
  culprit: 'Culpado',
  witness: 'Testemunha',
};

export const ROLE_DESCRIPTIONS: Record<DetectiveRole, string> = {
  detective: 'Interrogue os suspeitos e descubra quem foi.',
  culprit: 'Minta se precisar. Não deixe que te peguem.',
  witness: 'Diga a verdade e ajude o detetive.',
};
