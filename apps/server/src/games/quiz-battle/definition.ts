import type { Player, GameDefinition, MobileControllerType, PlayedItem, TVViewType } from '@tv-party-games/shared';
import { deal } from '../../content/deck.js';
import { quizDeck } from './questions.js';
import type { Question } from './questions.js';

const DEFAULT_QUESTIONS = 10;
const DEFAULT_TIME_LIMIT_MS = 20_000;
const MAX_POINTS = 1000;

// ─── State types ─────────────────────────────────────────────────────────────

export interface QuizPublicState {
  question: { id: string; text: string; options: string[] } | null;
  questionIndex: number;
  totalQuestions: number;
  answeredCount: number;
  answeredIds: string[]; // who has answered, never what
  totalPlayers: number;
  timeLeftMs: number;
  totalTimeMs: number;
  phase: 'answering' | 'revealing';
  // only populated during 'revealing'
  revealData?: {
    correctIndex: number;
    answers: { playerId: string; optionIndex: number; correct: boolean; points: number }[];
  };
}

export interface QuizPrivateState {
  myAnswer: number | null; // index chosen, null if not answered yet
  myPoints: number;        // points earned this round
  answered: boolean;
}

interface PlayerAnswer {
  optionIndex: number;
  timestamp: number;
  points: number;
}

interface QuizState {
  questions: Question[];
  currentIndex: number;
  answers: Map<string, PlayerAnswer>; // playerId → answer
  phaseStartTime: number;
  phase: 'answering' | 'revealing';
  playerIds: string[];
  activeIds: string[]; // still connected
  timeLimitMs: number;
}

export type QuizAction =
  | { type: 'answer'; data: { optionIndex: number } };

// ─── Definition ───────────────────────────────────────────────────────────────

export const quizBattleDefinition: GameDefinition<
  QuizState,
  QuizAction,
  QuizPublicState,
  QuizPrivateState
> = {
  info: {
    id: 'quiz-battle',
    name: 'Quiz Battle',
    description: 'Responda mais rápido que os outros para ganhar mais pontos!',
    emoji: '🧠',
    minPlayers: 2,
    maxPlayers: 20,
    estimatedMinutes: 5,
    totalRounds: DEFAULT_QUESTIONS,
    tags: ['trivia', 'speed'],
    roundOptions: [5, 10, 15],
  },

  initialize(players: Player[], rounds: number, settings?: Record<string, unknown>, seen?: readonly string[]): QuizState {
    const timeLimitMs = typeof settings?.quizTimeLimitMs === 'number'
      ? Math.min(60_000, Math.max(5_000, settings.quizTimeLimitMs))
      : DEFAULT_TIME_LIMIT_MS;
    return {
      questions: deal(quizDeck, seen).slice(0, rounds),
      currentIndex: 0,
      answers: new Map(),
      phaseStartTime: Date.now(),
      phase: 'answering',
      playerIds: players.map((p) => p.id),
      activeIds: players.map((p) => p.id),
      timeLimitMs,
    };
  },

  handleAction(state: QuizState, playerId: string, action: QuizAction): QuizState {
    if (state.phase !== 'answering') return state;
    if (state.answers.has(playerId)) return state; // already answered

    if (action.type === 'answer') {
      const count = state.questions[state.currentIndex]?.options.length ?? 0;
      const { optionIndex } = action.data;
      if (!Number.isInteger(optionIndex) || optionIndex < 0 || optionIndex >= count) return state;

      const elapsed = Date.now() - state.phaseStartTime;
      const timeRatio = Math.max(0, 1 - elapsed / state.timeLimitMs);
      const points = Math.round(MAX_POINTS * timeRatio);

      const newAnswers = new Map(state.answers);
      newAnswers.set(playerId, {
        optionIndex: action.data.optionIndex,
        timestamp: Date.now(),
        points,
      });

      const allAnswered = state.activeIds.every((id) => newAnswers.has(id));

      return {
        ...state,
        answers: newAnswers,
        phase: allAnswered ? 'revealing' : 'answering',
      };
    }

    return state;
  },

  setActivePlayers(state: QuizState, activeIds: string[]): QuizState {
    const done = activeIds.length > 0 && activeIds.every((id) => state.answers.has(id));
    return { ...state, activeIds, phase: done ? 'revealing' : state.phase };
  },

  getPlayed(state: QuizState): PlayedItem[] {
    const q = state.questions[state.currentIndex];
    return q ? [{ key: quizDeck.key(q), answers: state.answers.size, hits: [...state.answers.values()].filter((a) => a.optionIndex === q.correctIndex).length }] : [];
  },

  isPhaseOver(state: QuizState): boolean {
    if (state.phase === 'revealing') return true;
    const elapsed = Date.now() - state.phaseStartTime;
    return elapsed >= state.timeLimitMs;
  },

  nextPhase(state: QuizState): QuizState {
    return {
      ...state,
      currentIndex: state.currentIndex + 1,
      answers: new Map(),
      phaseStartTime: Date.now(),
      phase: 'answering',
    };
  },

  isGameOver(state: QuizState): boolean {
    return state.currentIndex >= state.questions.length - 1;
  },

  getPhaseScores(state: QuizState): Record<string, number> {
    const scores: Record<string, number> = {};
    const question = state.questions[state.currentIndex];
    if (!question) return scores;

    for (const [playerId, answer] of state.answers) {
      const correct = answer.optionIndex === question.correctIndex;
      scores[playerId] = correct ? answer.points : 0;
    }
    // Players who didn't answer get 0
    for (const playerId of state.playerIds) {
      if (!(playerId in scores)) scores[playerId] = 0;
    }
    return scores;
  },

  getPublicState(state: QuizState): QuizPublicState {
    const question = state.questions[state.currentIndex];
    const isRevealing = state.phase === 'revealing' || quizBattleDefinition.isPhaseOver(state);

    const revealData = isRevealing && question
      ? {
          correctIndex: question.correctIndex,
          answers: [...state.answers.entries()].map(([playerId, ans]) => ({
            playerId,
            optionIndex: ans.optionIndex,
            correct: ans.optionIndex === question.correctIndex,
            points: ans.optionIndex === question.correctIndex ? ans.points : 0,
          })),
        }
      : undefined;

    return {
      question: question
        ? { id: question.id, text: question.text, options: question.options }
        : null,
      questionIndex: state.currentIndex,
      totalQuestions: state.questions.length,
      answeredCount: state.answers.size,
      answeredIds: [...state.answers.keys()],
      totalPlayers: state.playerIds.length,
      timeLeftMs: Math.max(0, state.timeLimitMs - (Date.now() - state.phaseStartTime)),
      totalTimeMs: state.timeLimitMs,
      phase: isRevealing ? 'revealing' : 'answering',
      ...(revealData !== undefined && { revealData }),
    };
  },

  getPrivateState(state: QuizState, playerId: string): QuizPrivateState {
    const answer = state.answers.get(playerId);
    const question = state.questions[state.currentIndex];
    return {
      myAnswer: answer?.optionIndex ?? null,
      myPoints: answer && question && answer.optionIndex === question.correctIndex
        ? answer.points
        : 0,
      answered: state.answers.has(playerId),
    };
  },

  getTVView(_state: QuizState): TVViewType {
    return 'question';
  },

  getMobileController(state: QuizState, playerId: string): MobileControllerType {
    if (state.answers.has(playerId)) return 'waiting';
    return 'choice';
  },
};
