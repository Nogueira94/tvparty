import { createContext, useContext, type ReactNode } from 'react';
import { useRoomStore } from '../../stores/room.store.ts';
import type { ThreeCluesPublicState, ThreeCluesPrivateState } from '../../types/three-clues.ts';
import type { RoomPublicState } from '@tv-party-games/shared';

interface ThreeCluesContextValue {
  pub: ThreeCluesPublicState;
  priv: ThreeCluesPrivateState | null;
  myPlayerId: string | null;
  room: RoomPublicState | null;
}

const ThreeCluesContext = createContext<ThreeCluesContextValue | null>(null);

export function ThreeCluesProvider({ children }: { children: ReactNode }) {
  const gameState = useRoomStore((s) => s.gameState);
  const privateState = useRoomStore((s) => s.privateState) as ThreeCluesPrivateState | null;
  const myPlayerId = useRoomStore((s) => s.myPlayerId);
  const room = useRoomStore((s) => s.room);

  if (!gameState) return null;

  return (
    <ThreeCluesContext.Provider
      value={{ pub: gameState.publicState as ThreeCluesPublicState, priv: privateState, myPlayerId, room }}
    >
      {children}
    </ThreeCluesContext.Provider>
  );
}

export function useThreeClues(): ThreeCluesContextValue {
  const ctx = useContext(ThreeCluesContext);
  if (!ctx) throw new Error('useTresPistas must be inside TresPistasProvider');
  return ctx;
}
