import type { Player, GameDefinition, MobileControllerType, PlayedItem, TVViewType } from '@tv-party-games/shared';
import { deal } from '../../content/deck.js';
import { normalize } from '../text.js';
import { profileDeck } from './subjects.js';
import type { ProfileSubject, ProfileCategory } from './subjects.js';

// ─── Types ───────────────────────────────────────────────────────────────────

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
  roundAnswer: string | null; // only on round_over
  clueTimeLeftMs: number;
  subjectIndex: number;
  totalSubjects: number;
  guessMode: ProfileGuessMode;
  guessLimit: number;
  clueDurationMs: number;
  attempts: Record<string, number>; // tries per player this round (never the text)
}

export interface ProfilePrivateState {
  lastWrongGuess: string | null; // echoed back so the phone can say "not that"
  wrongCount: number;
  hasGuessedCorrectly: boolean;
  hasGuessedThisTip: boolean;    // true in one_per_tip mode after submitting this clue
  guessesRemaining: number | null; // null = unlimited; number = remaining for 'limited' mode
}

export type ProfileAction =
  | { type: 'submit_guess'; data: { guess: string } };

interface ProfileState {
  subjects: ProfileSubject[];
  currentSubjectIndex: number;
  currentClueIndex: number;
  clueStartTime: number;
  subPhase: ProfileSubPhase;
  roundOverStartTime: number | null;
  roundWinnerId: string | null;
  roundWinnerClueIndex: number | null;
  playerIds: string[];
  playerNames: Map<string, string>;
  correctGuessers: Set<string>;
  guessMode: ProfileGuessMode;
  guessLimit: number;
  guessedThisClue: Set<string>;        // playerIds who already submitted on current clue
  lastWrongGuess: Map<string, string>;
  guessCountByPlayer: Map<string, number>; // total guesses this round per player
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

const CLUE_DURATION_MS = 30_000;
const ROUND_OVER_DURATION_MS = 4_000;
const DEFAULT_GUESS_LIMIT = 5;
const GUESS_MODES: ProfileGuessMode[] = ['unlimited', 'one_per_tip', 'limited'];

function isCorrectGuess(guess: string, answer: string): boolean {
  const g = normalize(guess);
  const a = normalize(answer);
  if (!g) return false;
  if (g === a) return true;
  // "Albert Einstein" for "Einstein", "a torre eiffel" for "Torre Eiffel" — but no fishing with lists
  const words = g.split(/\s+/);
  const answerWords = a.split(/\s+/).length;
  if (words.length <= answerWords + 2 && ` ${words.join(' ')} `.includes(` ${a} `)) {
    return (g.match(/\d+/g) ?? []).length <= 1;
  }
  // Allow partial match (at least 60% of answer length)
  if (a.includes(g) && g.length >= Math.ceil(a.length * 0.6)) return true;
  return false;
}

// ─── Definition ──────────────────────────────────────────────────────────────

export const profileDefinition: GameDefinition<
  ProfileState,
  ProfileAction,
  ProfilePublicState,
  ProfilePrivateState
> = {
  info: {
    id: 'profile',
    name: 'Perfil',
    description: 'Adivinhe com dicas que vão do vago ao óbvio. Quanto antes, mais pontos!',
    emoji: '🕵️',
    minPlayers: 2,
    maxPlayers: 16,
    estimatedMinutes: 15,
    totalRounds: 7,
    tags: ['cultura geral', 'guessing'],
    roundOptions: [5, 7, 10],
  },

  initialize(players: Player[], rounds: number, settings?: Record<string, unknown>, seen?: readonly string[]): ProfileState {
    const shuffled = deal(profileDeck, seen).slice(0, rounds);
    const playerNames = new Map(players.map((p) => [p.id, p.name]));
    const guessMode = GUESS_MODES.find((m) => m === settings?.profileGuessMode) ?? 'unlimited';
    const guessLimit = typeof settings?.profileGuessLimit === 'number'
      ? Math.min(20, Math.max(1, Math.round(settings.profileGuessLimit)))
      : DEFAULT_GUESS_LIMIT;
    return {
      subjects: shuffled,
      currentSubjectIndex: 0,
      currentClueIndex: 0,
      clueStartTime: Date.now(),
      subPhase: 'guessing',
      roundOverStartTime: null,
      roundWinnerId: null,
      roundWinnerClueIndex: null,
      playerIds: players.map((p) => p.id),
      playerNames,
      correctGuessers: new Set(),
      guessMode,
      guessLimit,
      guessedThisClue: new Set(),
      lastWrongGuess: new Map(),
      guessCountByPlayer: new Map(players.map((p) => [p.id, 0])),
    };
  },

  handleAction(state: ProfileState, playerId: string, action: ProfileAction): ProfileState {
    if (action.type !== 'submit_guess') return state;
    if (state.subPhase !== 'guessing') return state;
    if (state.correctGuessers.has(playerId)) return state; // already guessed correctly

    // Enforce guess mode limits
    if (state.guessMode === 'one_per_tip' && state.guessedThisClue.has(playerId)) return state;
    if (state.guessMode === 'limited') {
      const count = state.guessCountByPlayer.get(playerId) ?? 0;
      if (count >= state.guessLimit) return state;
    }

    const subject = state.subjects[state.currentSubjectIndex];
    if (!subject) return state;

    const guess = String(action.data.guess ?? '').trim().slice(0, 60);
    if (!guess) return state;
    const correct = [subject.answer, ...(subject.aliases ?? [])].some((a) => isCorrectGuess(guess, a));

    // Track this guess
    const newGuessedThisClue = new Set(state.guessedThisClue);
    newGuessedThisClue.add(playerId);

    const newGuessCount = new Map(state.guessCountByPlayer);
    newGuessCount.set(playerId, (newGuessCount.get(playerId) ?? 0) + 1);

    if (correct) {
      const newCorrect = new Set(state.correctGuessers);
      newCorrect.add(playerId);
      return {
        ...state,
        correctGuessers: newCorrect,
        roundWinnerId: playerId,
        roundWinnerClueIndex: state.currentClueIndex,
        subPhase: 'round_over',
        roundOverStartTime: Date.now(),
        guessedThisClue: newGuessedThisClue,
        guessCountByPlayer: newGuessCount,
      };
    }

    return {
      ...state,
      lastWrongGuess: new Map(state.lastWrongGuess).set(playerId, guess),
      guessedThisClue: newGuessedThisClue,
      guessCountByPlayer: newGuessCount,
    };
  },

  tick(state: ProfileState): ProfileState {
    if (state.subPhase !== 'guessing') return state;

    const elapsed = Date.now() - state.clueStartTime;
    if (elapsed < CLUE_DURATION_MS) return state;

    // 30s elapsed — advance to next clue or round over
    const subject = state.subjects[state.currentSubjectIndex];
    if (!subject) return state;

    const nextClue = state.currentClueIndex + 1;
    if (nextClue < subject.clues.length) {
      return {
        ...state,
        currentClueIndex: nextClue,
        clueStartTime: Date.now(),
        guessedThisClue: new Set(), // reset per-clue tracking on new clue
      };
    }

    // All clues exhausted, no winner
    return {
      ...state,
      subPhase: 'round_over',
      roundOverStartTime: Date.now(),
    };
  },

  getPlayed(state: ProfileState): PlayedItem[] {
    const subject = state.subjects[state.currentSubjectIndex], over = state.subPhase === 'round_over';
    return subject ? [{ key: profileDeck.key(subject), answers: over ? 1 : 0, hits: over && state.roundWinnerId ? 1 : 0 }] : [];
  },

  isPhaseOver(state: ProfileState): boolean {
    if (state.subPhase !== 'round_over' || state.roundOverStartTime === null) return false;
    return Date.now() - state.roundOverStartTime >= ROUND_OVER_DURATION_MS;
  },

  nextPhase(state: ProfileState): ProfileState {
    return {
      ...state,
      currentSubjectIndex: state.currentSubjectIndex + 1,
      currentClueIndex: 0,
      clueStartTime: Date.now(),
      subPhase: 'guessing',
      roundOverStartTime: null,
      roundWinnerId: null,
      roundWinnerClueIndex: null,
      correctGuessers: new Set(),
      guessedThisClue: new Set(),
      lastWrongGuess: new Map(),
      guessCountByPlayer: new Map(state.playerIds.map((id) => [id, 0])),
    };
  },

  isGameOver(state: ProfileState): boolean {
    return state.currentSubjectIndex >= state.subjects.length - 1;
  },

  getPhaseScores(state: ProfileState): Record<string, number> {
    const scores: Record<string, number> = {};
    for (const id of state.playerIds) scores[id] = 0;

    if (state.roundWinnerId !== null && state.roundWinnerClueIndex !== null) {
      scores[state.roundWinnerId] = (20 - state.roundWinnerClueIndex) * 100;
    }

    return scores;
  },

  getPublicState(state: ProfileState): ProfilePublicState {
    const subject = state.subjects[state.currentSubjectIndex];
    const clueElapsed = Date.now() - state.clueStartTime;
    const clueTimeLeftMs = state.subPhase === 'guessing'
      ? Math.max(0, CLUE_DURATION_MS - clueElapsed)
      : 0;

    return {
      category: subject?.category ?? 'thing',
      currentClueIndex: state.currentClueIndex,
      revealedClues: subject?.clues.slice(0, state.currentClueIndex + 1) ?? [],
      subPhase: state.subPhase,
      roundWinnerId: state.roundWinnerId,
      roundWinnerName: state.roundWinnerId ? (state.playerNames.get(state.roundWinnerId) ?? null) : null,
      roundWinnerClueIndex: state.roundWinnerClueIndex,
      roundAnswer: state.subPhase === 'round_over' ? (subject?.answer ?? null) : null,
      clueTimeLeftMs,
      subjectIndex: state.currentSubjectIndex,
      totalSubjects: state.subjects.length,
      guessMode: state.guessMode,
      guessLimit: state.guessLimit,
      clueDurationMs: CLUE_DURATION_MS,
      attempts: Object.fromEntries(state.guessCountByPlayer),
    };
  },

  getPrivateState(state: ProfileState, playerId: string): ProfilePrivateState {
    const guessCount = state.guessCountByPlayer.get(playerId) ?? 0;
    return {
      lastWrongGuess: state.lastWrongGuess.get(playerId) ?? null,
      wrongCount: guessCount - (state.correctGuessers.has(playerId) ? 1 : 0),
      hasGuessedCorrectly: state.correctGuessers.has(playerId),
      hasGuessedThisTip: state.guessMode === 'one_per_tip'
        ? state.guessedThisClue.has(playerId)
        : false,
      guessesRemaining: state.guessMode === 'limited'
        ? Math.max(0, state.guessLimit - guessCount)
        : null,
    };
  },

  getTVView(_state: ProfileState): TVViewType {
    return 'custom';
  },

  getMobileController(state: ProfileState, playerId: string): MobileControllerType {
    if (state.subPhase === 'round_over') return 'waiting';
    if (state.correctGuessers.has(playerId)) return 'waiting';
    if (state.guessMode === 'one_per_tip' && state.guessedThisClue.has(playerId)) return 'waiting';
    if (state.guessMode === 'limited') {
      const count = state.guessCountByPlayer.get(playerId) ?? 0;
      if (count >= state.guessLimit) return 'waiting';
    }
    return 'text';
  },
};
