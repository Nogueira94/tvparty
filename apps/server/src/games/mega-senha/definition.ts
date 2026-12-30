import type { Player, GameDefinition, MobileControllerType, TVViewType } from '@tv-party-games/shared';

const MAX_ATTEMPTS = 10;
const GUESS_TIME_MS = 60_000;

// ─── Types ───────────────────────────────────────────────────────────────────

export type PegColor = 0 | 1 | 2 | 3 | 4 | 5;
export type PegCode = [PegColor, PegColor, PegColor, PegColor];

export interface GuessResult {
  attempt: number;      // 1-based row on the board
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
  secretCode: PegCode | null; // only revealed when game is over
}

export interface MegaSenhaPrivateState {
  mySubmission: PegCode | null;
}

export type MegaSenhaAction =
  | { type: 'submit_guess'; data: { guess: PegCode } };

interface MegaSenhaState {
  secretCode: PegCode;
  guesses: GuessResult[];
  currentAttempt: number;
  maxAttempts: number;
  roundPhase: 'guessing' | 'revealing';
  firstGuessThisRound: PegCode | null;
  submittedCount: number;
  submittedBy: Set<string>;
  won: boolean;
  phaseStartTime: number;
  playerIds: string[];
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function randomCode(): PegCode {
  return Array.from({ length: 4 }, () => Math.floor(Math.random() * 6)) as PegCode;
}

function isValidCode(code: unknown): code is PegCode {
  return (
    Array.isArray(code) &&
    code.length === 4 &&
    code.every((c) => Number.isInteger(c) && c >= 0 && c <= 5)
  );
}

function scoreGuess(guess: PegCode, secret: PegCode): { exact: number; partial: number } {
  let exact = 0;
  const secretRem: number[] = [];
  const guessRem: number[] = [];

  for (let i = 0; i < 4; i++) {
    if (guess[i] === secret[i]) {
      exact++;
    } else {
      secretRem.push(secret[i] as number);
      guessRem.push(guess[i] as number);
    }
  }

  let partial = 0;
  for (const color of guessRem) {
    const idx = secretRem.indexOf(color);
    if (idx !== -1) {
      partial++;
      secretRem.splice(idx, 1);
    }
  }

  return { exact, partial };
}

/** A round that timed out still uses up its row on the board. */
function withMissedAttempt(state: MegaSenhaState): GuessResult[] {
  if (state.firstGuessThisRound !== null) return state.guesses;
  if (state.guesses.some((g) => g.attempt === state.currentAttempt)) return state.guesses;
  return [
    ...state.guesses,
    { attempt: state.currentAttempt, guess: null, exact: 0, partial: 0, submittedBy: null },
  ];
}

// ─── Definition ──────────────────────────────────────────────────────────────

export const megaSenhaDefinition: GameDefinition<
  MegaSenhaState,
  MegaSenhaAction,
  MegaSenhaPublicState,
  MegaSenhaPrivateState
> = {
  info: {
    id: 'mega-senha',
    name: 'Mega Senha',
    description: 'Descubra o código secreto de 4 cores em 10 tentativas. Cooperativo!',
    emoji: '🔐',
    minPlayers: 1,
    maxPlayers: 20,
    estimatedMinutes: 5,
    totalRounds: MAX_ATTEMPTS,
    tags: ['cooperativo', 'lógica'],
  },

  initialize(players: Player[], _rounds: number): MegaSenhaState {
    return {
      secretCode: randomCode(),
      guesses: [],
      currentAttempt: 1,
      maxAttempts: MAX_ATTEMPTS,
      roundPhase: 'guessing',
      firstGuessThisRound: null,
      submittedCount: 0,
      submittedBy: new Set(),
      won: false,
      phaseStartTime: Date.now(),
      playerIds: players.map((p) => p.id),
    };
  },

  handleAction(state: MegaSenhaState, playerId: string, action: MegaSenhaAction): MegaSenhaState {
    if (state.roundPhase !== 'guessing') return state;
    if (action.type !== 'submit_guess') return state;
    if (state.submittedBy.has(playerId)) return state; // already submitted this round

    const guess = action.data.guess;
    if (!isValidCode(guess)) return state;

    const newSubmittedBy = new Set(state.submittedBy);
    newSubmittedBy.add(playerId);

    // Only the first valid submission counts as the actual guess
    if (state.firstGuessThisRound !== null) {
      return { ...state, submittedCount: state.submittedCount + 1, submittedBy: newSubmittedBy };
    }

    const { exact, partial } = scoreGuess(guess, state.secretCode);
    const won = exact === 4;

    const newGuess: GuessResult = { attempt: state.currentAttempt, guess, exact, partial, submittedBy: playerId };

    return {
      ...state,
      firstGuessThisRound: guess,
      guesses: [...state.guesses, newGuess],
      submittedCount: state.submittedCount + 1,
      submittedBy: newSubmittedBy,
      roundPhase: 'revealing',
      won,
    };
  },

  isPhaseOver(state: MegaSenhaState): boolean {
    if (state.roundPhase === 'revealing') return true;
    return Date.now() - state.phaseStartTime >= GUESS_TIME_MS;
  },

  nextPhase(state: MegaSenhaState): MegaSenhaState {
    return {
      ...state,
      guesses: withMissedAttempt(state),
      currentAttempt: state.currentAttempt + 1,
      roundPhase: 'guessing',
      firstGuessThisRound: null,
      submittedCount: 0,
      submittedBy: new Set(),
      phaseStartTime: Date.now(),
    };
  },

  isGameOver(state: MegaSenhaState): boolean {
    return state.won || state.currentAttempt >= state.maxAttempts;
  },

  getPhaseScores(state: MegaSenhaState): Record<string, number> {
    const scores: Record<string, number> = {};
    // Award points only on win; otherwise 0
    const pts = state.won ? Math.max(0, (11 - state.currentAttempt) * 100) : 0;
    for (const id of state.playerIds) {
      scores[id] = pts;
    }
    return scores;
  },

  getPublicState(state: MegaSenhaState): MegaSenhaPublicState {
    // The last attempt counts as "game over" from its first second, so also require the round to be over
    const roundDone = megaSenhaDefinition.isPhaseOver(state);
    const isOver = roundDone && megaSenhaDefinition.isGameOver(state);
    return {
      guesses: roundDone ? withMissedAttempt(state) : state.guesses,
      currentAttempt: state.currentAttempt,
      maxAttempts: state.maxAttempts,
      roundPhase: roundDone ? 'revealing' : 'guessing',
      submittedCount: state.submittedCount,
      won: state.won,
      timeLeftMs: Math.max(0, GUESS_TIME_MS - (Date.now() - state.phaseStartTime)),
      totalTimeMs: GUESS_TIME_MS,
      secretCode: isOver ? state.secretCode : null,
    };
  },

  getPrivateState(state: MegaSenhaState, playerId: string): MegaSenhaPrivateState {
    // Find the submission from this player for the current round
    const currentGuess = state.submittedBy.has(playerId) ? state.firstGuessThisRound : null;
    return { mySubmission: currentGuess };
  },

  getTVView(_state: MegaSenhaState): TVViewType {
    return 'custom';
  },

  getMobileController(state: MegaSenhaState, playerId: string): MobileControllerType {
    if (state.roundPhase === 'revealing') return 'waiting';
    if (state.submittedBy.has(playerId)) return 'waiting';
    return 'custom';
  },
};
