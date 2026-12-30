import type { Player, GameDefinition, MobileControllerType, TVViewType } from '@tv-party-games/shared';
import { shuffle } from '../text.js';

// ─── Types ───────────────────────────────────────────────────────────────────

export type DetetiveRole = 'detetive' | 'culpado' | 'testemunha';

export type DetetiveSubPhase =
  | 'atribuicao'    // role cards shown to players
  | 'investigacao'  // detetive picks suspect + writes question
  | 'resposta'      // chosen suspect answers sim/nao
  | 'acusacao'      // detetive picks who the culpado is
  | 'revelacao';    // all roles revealed, verdict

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
  culpadoId: string | null; // only on revelacao
  detetiveCorrect: boolean | null; // only on revelacao
  revealData: RevealEntry[] | null; // only on revelacao
  timeLeftMs: number;
  totalTimeMs: number;
  roundsLeft: number;
  totalRounds: number;
}

export interface DetetivePrivateState {
  myRole: DetetiveRole | null;
  isMyTurnToAct: boolean; // detetive picks / accuses
  isMyTurnToAnswer: boolean; // chosen suspect
}

export type DetetiveAction =
  | { type: 'pick_suspect'; data: { suspectId: string } }
  | { type: 'ask_question'; data: { question: string } }
  | { type: 'answer_question'; data: { answer: 'sim' | 'nao' } }
  | { type: 'accuse'; data: { accusedId: string } };

interface DetetiveState {
  roles: Map<string, DetetiveRole>; // playerId → role
  playerIds: string[];
  playerNames: Map<string, string>;
  detetiveId: string;
  culpadoId: string;
  testemunhaIds: string[];
  subPhase: DetetiveSubPhase;
  subPhaseStartTime: number;
  currentSuspectId: string | null;
  currentQuestion: string | null;
  currentAnswer: 'sim' | 'nao' | null;
  qaLog: QAEntry[];
  accusedId: string | null;
  interrogatedCount: number; // how many suspects detetive has questioned
  maxRounds: number;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

const ATRIBUICAO_MS = 10_000;
const INVESTIGACAO_MS = 45_000;
const RESPOSTA_MS = 30_000;
const ACUSACAO_MS = 45_000;

const REVELACAO_MS = 8_000;

const PHASE_MS: Record<DetetiveSubPhase, number> = {
  atribuicao: ATRIBUICAO_MS,
  investigacao: INVESTIGACAO_MS,
  resposta: RESPOSTA_MS,
  acusacao: ACUSACAO_MS,
  revelacao: REVELACAO_MS,
};

// ─── Definition ──────────────────────────────────────────────────────────────

export const detetiveDefinition: GameDefinition<
  DetetiveState,
  DetetiveAction,
  DetetivePublicState,
  DetetivePrivateState
> = {
  info: {
    id: 'detetive',
    name: 'Detetive',
    description: 'Um culpado, um detetive e testemunhas. Você consegue descobrir quem é o culpado?',
    emoji: '🔍',
    minPlayers: 3,
    maxPlayers: 10,
    estimatedMinutes: 10,
    totalRounds: 1, // single round per game
    tags: ['roles', 'social', 'investigação'],
  },

  initialize(players: Player[], _rounds: number): DetetiveState {
    const ids = players.map((p) => p.id);
    const shuffled = shuffle(ids);

    const detetiveId = shuffled[0]!;
    const culpadoId = shuffled[1]!;
    const testemunhaIds = shuffled.slice(2);

    const roles = new Map<string, DetetiveRole>();
    roles.set(detetiveId, 'detetive');
    roles.set(culpadoId, 'culpado');
    for (const id of testemunhaIds) roles.set(id, 'testemunha');

    const playerNames = new Map(players.map((p) => [p.id, p.name]));

    return {
      roles,
      playerIds: ids,
      playerNames,
      detetiveId,
      culpadoId,
      testemunhaIds,
      subPhase: 'atribuicao',
      subPhaseStartTime: Date.now(),
      currentSuspectId: null,
      currentQuestion: null,
      currentAnswer: null,
      qaLog: [],
      accusedId: null,
      interrogatedCount: 0,
      maxRounds: testemunhaIds.length + 1, // detetive questions each non-detetive once
    };
  },

  handleAction(state: DetetiveState, playerId: string, action: DetetiveAction): DetetiveState {
    if (action.type === 'pick_suspect') {
      if (state.subPhase !== 'investigacao') return state;
      if (playerId !== state.detetiveId) return state;
      const { suspectId } = action.data;
      if (state.playerIds.indexOf(suspectId) === -1) return state;
      if (suspectId === state.detetiveId) return state;

      return {
        ...state,
        currentSuspectId: suspectId,
        currentQuestion: null,
        subPhase: 'investigacao', // still in investigacao until question submitted
        subPhaseStartTime: Date.now(),
      };
    }

    if (action.type === 'ask_question') {
      if (state.subPhase !== 'investigacao') return state;
      if (playerId !== state.detetiveId) return state;
      if (!state.currentSuspectId) return state;
      const question = String(action.data.question ?? '').trim().slice(0, 140);
      if (!question) return state;

      return {
        ...state,
        currentQuestion: question,
        subPhase: 'resposta',
        subPhaseStartTime: Date.now(),
      };
    }

    if (action.type === 'answer_question') {
      if (state.subPhase !== 'resposta') return state;
      if (playerId !== state.currentSuspectId) return state;
      if (action.data.answer !== 'sim' && action.data.answer !== 'nao') return state;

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
        subPhase: allInterrogated ? 'acusacao' : 'investigacao',
        subPhaseStartTime: Date.now(),
      };
    }

    if (action.type === 'accuse') {
      if (state.subPhase !== 'acusacao') return state;
      if (playerId !== state.detetiveId) return state;
      const { accusedId } = action.data;
      if (accusedId === state.detetiveId) return state;
      if (state.playerIds.indexOf(accusedId) === -1) return state;

      return {
        ...state,
        accusedId,
        subPhase: 'revelacao',
        subPhaseStartTime: Date.now(),
      };
    }

    return state;
  },

  tick(state: DetetiveState): DetetiveState {
    const elapsed = Date.now() - state.subPhaseStartTime;

    if (state.subPhase === 'atribuicao' && elapsed >= ATRIBUICAO_MS) {
      return { ...state, subPhase: 'investigacao', subPhaseStartTime: Date.now() };
    }

    if (state.subPhase === 'investigacao' && elapsed >= INVESTIGACAO_MS) {
      // Running out of time costs the detective that interrogation, so an idle detective can't stall the game
      const interrogatedCount = state.interrogatedCount + 1;
      return {
        ...state,
        interrogatedCount,
        subPhase: interrogatedCount >= state.maxRounds ? 'acusacao' : 'investigacao',
        currentSuspectId: null,
        currentQuestion: null,
        subPhaseStartTime: Date.now(),
      };
    }

    if (state.subPhase === 'resposta' && elapsed >= RESPOSTA_MS) {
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
          subPhase: allInterrogated ? 'acusacao' : 'investigacao',
          subPhaseStartTime: Date.now(),
        };
      }
      return { ...state, subPhase: 'investigacao', subPhaseStartTime: Date.now() };
    }

    if (state.subPhase === 'acusacao' && elapsed >= ACUSACAO_MS) {
      // Force random accusation if detetive didn't act
      const suspects = state.playerIds.filter((id) => id !== state.detetiveId);
      const randomAccused = suspects[Math.floor(Math.random() * suspects.length)] ?? suspects[0] ?? state.playerIds[0]!;
      return {
        ...state,
        accusedId: randomAccused,
        subPhase: 'revelacao',
        subPhaseStartTime: Date.now(),
      };
    }

    return state;
  },

  isPhaseOver(state: DetetiveState): boolean {
    // Wait 8s in revelacao so players can read the reveal before results screen
    if (state.subPhase !== 'revelacao') return false;
    return Date.now() - state.subPhaseStartTime >= REVELACAO_MS;
  },

  nextPhase(state: DetetiveState): DetetiveState {
    // Single round game — no next phase
    return state;
  },

  isGameOver(_state: DetetiveState): boolean {
    return true; // always game over after revelacao
  },

  getPhaseScores(state: DetetiveState): Record<string, number> {
    const scores: Record<string, number> = {};
    for (const id of state.playerIds) scores[id] = 0;

    const detetiveCorrect = state.accusedId === state.culpadoId;

    if (detetiveCorrect) {
      scores[state.detetiveId] = 1000;
    } else {
      scores[state.culpadoId] = state.maxRounds * 100;
    }

    for (const id of state.testemunhaIds) {
      scores[id] = 100;
    }

    return scores;
  },

  getPublicState(state: DetetiveState): DetetivePublicState {
    const elapsed = Date.now() - state.subPhaseStartTime;
    let timeLeftMs = 0;

    if (state.subPhase === 'atribuicao') timeLeftMs = Math.max(0, ATRIBUICAO_MS - elapsed);
    else if (state.subPhase === 'investigacao') timeLeftMs = Math.max(0, INVESTIGACAO_MS - elapsed);
    else if (state.subPhase === 'resposta') timeLeftMs = Math.max(0, RESPOSTA_MS - elapsed);
    else if (state.subPhase === 'acusacao') timeLeftMs = Math.max(0, ACUSACAO_MS - elapsed);

    const isReveal = state.subPhase === 'revelacao';
    const detetiveCorrect = isReveal ? state.accusedId === state.culpadoId : null;

    const revealData: RevealEntry[] | null = isReveal
      ? state.playerIds.map((id) => ({
          playerId: id,
          playerName: state.playerNames.get(id) ?? '?',
          role: state.roles.get(id) ?? 'testemunha',
        }))
      : null;

    return {
      subPhase: state.subPhase,
      detetiveId: state.detetiveId,
      detetiveName: state.playerNames.get(state.detetiveId) ?? null,
      currentSuspectId: state.currentSuspectId,
      currentSuspectName: state.currentSuspectId ? (state.playerNames.get(state.currentSuspectId) ?? null) : null,
      currentQuestion: state.currentQuestion,
      qaLog: state.qaLog,
      accusedId: state.accusedId,
      accusedName: state.accusedId ? (state.playerNames.get(state.accusedId) ?? null) : null,
      culpadoId: isReveal ? state.culpadoId : null,
      detetiveCorrect,
      revealData,
      timeLeftMs,
      totalTimeMs: PHASE_MS[state.subPhase],
      roundsLeft: state.maxRounds - state.interrogatedCount,
      totalRounds: state.maxRounds,
    };
  },

  getPrivateState(state: DetetiveState, playerId: string): DetetivePrivateState {
    const myRole = state.roles.get(playerId) ?? null;
    const isMyTurnToAct =
      (state.subPhase === 'investigacao' || state.subPhase === 'acusacao') &&
      playerId === state.detetiveId;
    const isMyTurnToAnswer =
      state.subPhase === 'resposta' && playerId === state.currentSuspectId;

    return { myRole, isMyTurnToAct, isMyTurnToAnswer };
  },

  getTVView(_state: DetetiveState): TVViewType {
    return 'custom';
  },

  getMobileController(state: DetetiveState, playerId: string): MobileControllerType {
    if (state.subPhase === 'atribuicao') return 'waiting';
    if (
      (state.subPhase === 'investigacao' || state.subPhase === 'acusacao') &&
      playerId === state.detetiveId
    ) return 'custom';
    if (state.subPhase === 'resposta' && playerId === state.currentSuspectId) return 'choice';
    return 'waiting';
  },
};
