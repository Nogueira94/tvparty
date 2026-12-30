import { createContext, useContext, type ReactNode } from 'react';
import { useRoomStore } from '../../stores/room.store.ts';
import type { CodeBreakerPublicState, CodeBreakerPrivateState } from '../../types/code-breaker.ts';
import type { RoomPublicState } from '@tv-party-games/shared';

interface CodeBreakerContextValue {
  pub: CodeBreakerPublicState;
  priv: CodeBreakerPrivateState | null;
  myPlayerId: string | null;
  room: RoomPublicState | null;
}

const CodeBreakerContext = createContext<CodeBreakerContextValue | null>(null);

export function CodeBreakerProvider({ children }: { children: ReactNode }) {
  const gameState = useRoomStore((s) => s.gameState);
  const privateState = useRoomStore((s) => s.privateState) as CodeBreakerPrivateState | null;
  const myPlayerId = useRoomStore((s) => s.myPlayerId);
  const room = useRoomStore((s) => s.room);

  if (!gameState) return null;

  return (
    <CodeBreakerContext.Provider
      value={{ pub: gameState.publicState as CodeBreakerPublicState, priv: privateState, myPlayerId, room }}
    >
      {children}
    </CodeBreakerContext.Provider>
  );
}

export function useCodeBreaker(): CodeBreakerContextValue {
  const ctx = useContext(CodeBreakerContext);
  if (!ctx) throw new Error('useMegaSenha must be inside MegaSenhaProvider');
  return ctx;
}
