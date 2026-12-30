import { createContext, useContext, type ReactNode } from 'react';
import { useRoomStore } from '../../stores/room.store.ts';
import type { DetetivePublicState, DetetivePrivateState } from '../../types/detetive.ts';
import type { RoomPublicState } from '@tv-party-games/shared';

interface DetetiveContextValue {
  pub: DetetivePublicState;
  priv: DetetivePrivateState | null;
  myPlayerId: string | null;
  room: RoomPublicState | null;
}

const DetetiveContext = createContext<DetetiveContextValue | null>(null);

export function DetetiveProvider({ children }: { children: ReactNode }) {
  const gameState = useRoomStore((s) => s.gameState);
  const privateState = useRoomStore((s) => s.privateState) as DetetivePrivateState | null;
  const myPlayerId = useRoomStore((s) => s.myPlayerId);
  const room = useRoomStore((s) => s.room);

  if (!gameState) return null;

  return (
    <DetetiveContext.Provider
      value={{ pub: gameState.publicState as DetetivePublicState, priv: privateState, myPlayerId, room }}
    >
      {children}
    </DetetiveContext.Provider>
  );
}

export function useDetetive(): DetetiveContextValue {
  const ctx = useContext(DetetiveContext);
  if (!ctx) throw new Error('useDetetive must be inside DetetiveProvider');
  return ctx;
}
