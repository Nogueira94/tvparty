export type DetetiveRole = 'detetive' | 'culpado' | 'testemunha';

export type DetetiveSubPhase =
  | 'atribuicao'
  | 'investigacao'
  | 'resposta'
  | 'acusacao'
  | 'revelacao';

export interface QAEntry {
  suspectId: string;
  suspectName: string;
  question: string;
  answer: 'sim' | 'nao' | null;
}

export interface RevealEntry {
  playerId: string;
  playerName: string;
  role: DetetiveRole;
}

export interface DetetivePublicState {
  subPhase: DetetiveSubPhase;
  detetiveId: string | null;
  detetiveName: string | null;
  currentSuspectId: string | null;
  currentSuspectName: string | null;
  currentQuestion: string | null;
  qaLog: QAEntry[];
  accusedId: string | null;
  accusedName: string | null;
  culpadoId: string | null;
  detetiveCorrect: boolean | null;
  revealData: RevealEntry[] | null;
  timeLeftMs: number;
  totalTimeMs: number;
  roundsLeft: number;
  totalRounds: number;
}

export interface DetetivePrivateState {
  myRole: DetetiveRole | null;
  isMyTurnToAct: boolean;
  isMyTurnToAnswer: boolean;
}

export const ROLE_LABELS: Record<DetetiveRole, string> = {
  detetive: 'Detetive',
  culpado: 'Culpado',
  testemunha: 'Testemunha',
};

export const ROLE_DESCRIPTIONS: Record<DetetiveRole, string> = {
  detetive: 'Interrogue os suspeitos e descubra quem foi.',
  culpado: 'Minta se precisar. Não deixe que te peguem.',
  testemunha: 'Diga a verdade e ajude o detetive.',
};
