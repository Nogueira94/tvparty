import type { Player, GameDefinition, MobileControllerType, TVViewType } from '@tv-party-games/shared';
import { shuffle } from '../text.js';

// ─── Types ───────────────────────────────────────────────────────────────────

export type DetectiveRole = 'detective' | 'culprit' | 'witness';

export type DetectiveSubPhase =
  | 'assignment'    // role cards shown to players
  | 'investigation'  // detetive picks suspect + writes question
  | 'answer'      // chosen suspect answers sim/nao
  | 'accusation'      // detetive picks who the culpado is
  | 'reveal';    // all roles revealed, verdict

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
  culpritId: string | null; // only on revelacao
  detectiveCorrect: boolean | null; // only on revelacao
  revealData: RevealEntry[] | null; // only on revelacao
  timeLeftMs: number;
  totalTimeMs: number;
  roundsLeft: number;
  totalRounds: number;
}

export interface DetectivePrivateState {
  myRole: DetectiveRole | null;
  isMyTurnToAct: boolean; // detetive picks / accuses
  isMyTurnToAnswer: boolean; // chosen suspect
}

export type DetectiveAction =
  | { type: 'pick_suspect'; data: { suspectId: string } }
  | { type: 'ask_question'; data: { question: string } }
  | { type: 'answer_question'; data: { answer: 'yes' | 'no' } }
  | { type: 'accuse'; data: { accusedId: string } };

interface DetectiveState {
  roles: Map<string, DetectiveRole>; // playerId → role
  playerIds: string[];
  playerNames: Map<string, string>;
  detectiveId: string;
  culpritId: string;
  witnessIds: string[];
  subPhase: DetectiveSubPhase;
  subPhaseStartTime: number;
  currentSuspectId: string | null;
  currentQuestion: string | null;
  currentAnswer: 'yes' | 'no' | null;
  qaLog: QAEntry[];
  accusedId: string | null;
  interrogatedCount: number; // how many suspects detetive has questioned
  maxRounds: number;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

const ASSIGNMENT_MS = 10_000;
const INVESTIGATION_MS = 45_000;
const ANSWER_MS = 30_000;
const ACCUSATION_MS = 45_000;

const REVEAL_MS = 8_000;

const PHASE_MS: Record<DetectiveSubPhase, number> = {
  assignment: ASSIGNMENT_MS,
  investigation: INVESTIGATION_MS,
  answer: ANSWER_MS,
  accusation: ACCUSATION_MS,
  reveal: REVEAL_MS,
};

// ─── Definition ──────────────────────────────────────────────────────────────

export const detectiveDefinition: GameDefinition<
  DetectiveState,
  DetectiveAction,
  DetectivePublicState,
  DetectivePrivateState
> = {
  info: {
    id: 'detective',
    name: 'Detetive',
    description: 'Um culpado, um detetive e testemunhas. Você consegue descobrir quem é o culpado?',
    emoji: '🔍',
    minPlayers: 3,
    maxPlayers: 10,
    estimatedMinutes: 10,
    totalRounds: 1, // single round per game
    tags: ['roles', 'social', 'investigação'],
  },

  initialize(players: Player[], _rounds: number): DetectiveState {
    const ids = players.map((p) => p.id);
    const shuffled = shuffle(ids);

    const detectiveId = shuffled[0]!;
    const culpritId = shuffled[1]!;
    const witnessIds = shuffled.slice(2);

    const roles = new Map<string, DetectiveRole>();
    roles.set(detectiveId, 'detective');
    roles.set(culpritId, 'culprit');
    for (const id of witnessIds) roles.set(id, 'witness');

    const playerNames = new Map(players.map((p) => [p.id, p.name]));

    return {
      roles,
      playerIds: ids,
      playerNames,
      detectiveId,
      culpritId,
      witnessIds,
      subPhase: 'assignment',
      subPhaseStartTime: Date.now(),
      currentSuspectId: null,
      currentQuestion: null,
      currentAnswer: null,
      qaLog: [],
      accusedId: null,
      interrogatedCount: 0,
      maxRounds: witnessIds.length + 1, // detetive questions each non-detetive once
    };
  },

  handleAction(state: DetectiveState, playerId: string, action: DetectiveAction): DetectiveState {
    if (action.type === 'pick_suspect') {
      if (state.subPhase !== 'investigation') return state;
      if (playerId !== state.detectiveId) return state;
      const { suspectId } = action.data;
      if (state.playerIds.indexOf(suspectId) === -1) return state;
      if (suspectId === state.detectiveId) return state;

      return {
        ...state,
        currentSuspectId: suspectId,
        currentQuestion: null,
        subPhase: 'investigation', // still in investigacao until question submitted
        subPhaseStartTime: Date.now(),
      };
    }

    if (action.type === 'ask_question') {
      if (state.subPhase !== 'investigation') return state;
      if (playerId !== state.detectiveId) return state;
      if (!state.currentSuspectId) return state;
      const question = String(action.data.question ?? '').trim().slice(0, 140);
      if (!question) return state;

      return {
        ...state,
        currentQuestion: question,
        subPhase: 'answer',
        subPhaseStartTime: Date.now(),
      };
    }

    if (action.type === 'answer_question') {
      if (state.subPhase !== 'answer') return state;
      if (playerId !== state.currentSuspectId) return state;
      if (action.data.answer !== 'yes' && action.data.answer !== 'no') return state;

      const suspectName = state.playerNames.get(state.currentSuspectId) ?? '?';
      const newEntry: QAEntry = {
        suspectId: state.currentSuspectId,
        suspectName,
        question: state.currentQuestion ?? '',
        answer: action.data.answer,
      };

      const newLog = [...state.qaLog, newEntry];
      const newInterrogated = state.interrogatedCount + 1;
      const allInterrogated = newInterrogated >= state.maxRounds;

      return {
        ...state,
        qaLog: newLog,
        interrogatedCount: newInterrogated,
        currentSuspectId: null,
        currentQuestion: null,
        currentAnswer: action.data.answer,
        subPhase: allInterrogated ? 'accusation' : 'investigation',
        subPhaseStartTime: Date.now(),
      };
    }

    if (action.type === 'accuse') {
      if (state.subPhase !== 'accusation') return state;
      if (playerId !== state.detectiveId) return state;
      const { accusedId } = action.data;
      if (accusedId === state.detectiveId) return state;
      if (state.playerIds.indexOf(accusedId) === -1) return state;

      return {
        ...state,
        accusedId,
        subPhase: 'reveal',
        subPhaseStartTime: Date.now(),
      };
    }

    return state;
  },

  tick(state: DetectiveState): DetectiveState {
    const elapsed = Date.now() - state.subPhaseStartTime;

    if (state.subPhase === 'assignment' && elapsed >= ASSIGNMENT_MS) {
      return { ...state, subPhase: 'investigation', subPhaseStartTime: Date.now() };
    }

    if (state.subPhase === 'investigation' && elapsed >= INVESTIGATION_MS) {
      // Running out of time costs the detective that interrogation, so an idle detective can't stall the game
      const interrogatedCount = state.interrogatedCount + 1;
      return {
        ...state,
        interrogatedCount,
        subPhase: interrogatedCount >= state.maxRounds ? 'accusation' : 'investigation',
        currentSuspectId: null,
        currentQuestion: null,
        subPhaseStartTime: Date.now(),
      };
    }

    if (state.subPhase === 'answer' && elapsed >= ANSWER_MS) {
      // Suspect didn't answer in time — log as null
      if (state.currentSuspectId && state.currentQuestion) {
        const suspectName = state.playerNames.get(state.currentSuspectId) ?? '?';
        const newEntry: QAEntry = {
          suspectId: state.currentSuspectId,
          suspectName,
          question: state.currentQuestion,
          answer: null,
        };
        const newLog = [...state.qaLog, newEntry];
        const newInterrogated = state.interrogatedCount + 1;
        const allInterrogated = newInterrogated >= state.maxRounds;
        return {
          ...state,
          qaLog: newLog,
          interrogatedCount: newInterrogated,
          currentSuspectId: null,
          currentQuestion: null,
          subPhase: allInterrogated ? 'accusation' : 'investigation',
          subPhaseStartTime: Date.now(),
        };
      }
      return { ...state, subPhase: 'investigation', subPhaseStartTime: Date.now() };
    }

    if (state.subPhase === 'accusation' && elapsed >= ACCUSATION_MS) {
      // Force random accusation if detetive didn't act
      const suspects = state.playerIds.filter((id) => id !== state.detectiveId);
      const randomAccused = suspects[Math.floor(Math.random() * suspects.length)] ?? suspects[0] ?? state.playerIds[0]!;
      return {
        ...state,
        accusedId: randomAccused,
        subPhase: 'reveal',
        subPhaseStartTime: Date.now(),
      };
    }

    return state;
  },

  isPhaseOver(state: DetectiveState): boolean {
    // Wait 8s in revelacao so players can read the reveal before results screen
    if (state.subPhase !== 'reveal') return false;
    return Date.now() - state.subPhaseStartTime >= REVEAL_MS;
  },

  nextPhase(state: DetectiveState): DetectiveState {
    // Single round game — no next phase
    return state;
  },

  isGameOver(_state: DetectiveState): boolean {
    return true; // always game over after revelacao
  },

  getPhaseScores(state: DetectiveState): Record<string, number> {
    const scores: Record<string, number> = {};
    for (const id of state.playerIds) scores[id] = 0;

    const detectiveCorrect = state.accusedId === state.culpritId;

    if (detectiveCorrect) {
      scores[state.detectiveId] = 1000;
    } else {
      scores[state.culpritId] = state.maxRounds * 100;
    }

    for (const id of state.witnessIds) {
      scores[id] = 100;
    }

    return scores;
  },

  getPublicState(state: DetectiveState): DetectivePublicState {
    const elapsed = Date.now() - state.subPhaseStartTime;
    let timeLeftMs = 0;

    if (state.subPhase === 'assignment') timeLeftMs = Math.max(0, ASSIGNMENT_MS - elapsed);
    else if (state.subPhase === 'investigation') timeLeftMs = Math.max(0, INVESTIGATION_MS - elapsed);
    else if (state.subPhase === 'answer') timeLeftMs = Math.max(0, ANSWER_MS - elapsed);
    else if (state.subPhase === 'accusation') timeLeftMs = Math.max(0, ACCUSATION_MS - elapsed);

    const isReveal = state.subPhase === 'reveal';
    const detectiveCorrect = isReveal ? state.accusedId === state.culpritId : null;

    const revealData: RevealEntry[] | null = isReveal
      ? state.playerIds.map((id) => ({
          playerId: id,
          playerName: state.playerNames.get(id) ?? '?',
          role: state.roles.get(id) ?? 'witness',
        }))
      : null;

    return {
      subPhase: state.subPhase,
      detectiveId: state.detectiveId,
      detectiveName: state.playerNames.get(state.detectiveId) ?? null,
      currentSuspectId: state.currentSuspectId,
      currentSuspectName: state.currentSuspectId ? (state.playerNames.get(state.currentSuspectId) ?? null) : null,
      currentQuestion: state.currentQuestion,
      qaLog: state.qaLog,
      accusedId: state.accusedId,
      accusedName: state.accusedId ? (state.playerNames.get(state.accusedId) ?? null) : null,
      culpritId: isReveal ? state.culpritId : null,
      detectiveCorrect,
      revealData,
      timeLeftMs,
      totalTimeMs: PHASE_MS[state.subPhase],
      roundsLeft: state.maxRounds - state.interrogatedCount,
      totalRounds: state.maxRounds,
    };
  },

  getPrivateState(state: DetectiveState, playerId: string): DetectivePrivateState {
    const myRole = state.roles.get(playerId) ?? null;
    const isMyTurnToAct =
      (state.subPhase === 'investigation' || state.subPhase === 'accusation') &&
      playerId === state.detectiveId;
    const isMyTurnToAnswer =
      state.subPhase === 'answer' && playerId === state.currentSuspectId;

    return { myRole, isMyTurnToAct, isMyTurnToAnswer };
  },

  getTVView(_state: DetectiveState): TVViewType {
    return 'custom';
  },

  getMobileController(state: DetectiveState, playerId: string): MobileControllerType {
    if (state.subPhase === 'assignment') return 'waiting';
    if (
      (state.subPhase === 'investigation' || state.subPhase === 'accusation') &&
      playerId === state.detectiveId
    ) return 'custom';
    if (state.subPhase === 'answer' && playerId === state.currentSuspectId) return 'choice';
    return 'waiting';
  },
};
