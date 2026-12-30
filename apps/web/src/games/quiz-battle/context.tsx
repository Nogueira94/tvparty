import { createContext, useContext, type ReactNode } from 'react';
import { useRoomStore } from '../../stores/room.store.ts';
import type { QuizPublicState, QuizPrivateState } from '../../types/quiz.ts';
import type { RoomPublicState } from '@tv-party-games/shared';

interface QuizGameContextValue {
  pub: QuizPublicState;
  priv: QuizPrivateState | null;
  myPlayerId: string | null;
  room: RoomPublicState | null;
}

const QuizGameContext = createContext<QuizGameContextValue | null>(null);

export function QuizGameProvider({ children }: { children: ReactNode }) {
  const gameState = useRoomStore((s) => s.gameState);
  const privateState = useRoomStore((s) => s.privateState) as QuizPrivateState | null;
  const myPlayerId = useRoomStore((s) => s.myPlayerId);
  const room = useRoomStore((s) => s.room);

  if (!gameState) return null;

  return (
    <QuizGameContext.Provider
      value={{ pub: gameState.publicState as QuizPublicState, priv: privateState, myPlayerId, room }}
    >
      {children}
    </QuizGameContext.Provider>
  );
}

export function useQuizGame(): QuizGameContextValue {
  const ctx = useContext(QuizGameContext);
  if (!ctx) throw new Error('useQuizGame must be inside QuizGameProvider');
  return ctx;
}
