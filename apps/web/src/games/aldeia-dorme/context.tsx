import { createContext, useContext, type ReactNode } from 'react';
import { useRoomStore } from '../../stores/room.store.ts';
import type { AldeiaPublicState, AldeiaPrivateState } from '../../types/aldeia-dorme.ts';
import type { RoomPublicState } from '@tv-party-games/shared';

interface AldeiaContextValue {
  pub: AldeiaPublicState;
  priv: AldeiaPrivateState | null;
  myPlayerId: string | null;
  room: RoomPublicState | null;
}

const AldeiaContext = createContext<AldeiaContextValue | null>(null);

export function AldeiaProvider({ children }: { children: ReactNode }) {
  const gameState = useRoomStore((s) => s.gameState);
  const privateState = useRoomStore((s) => s.privateState) as AldeiaPrivateState | null;
  const myPlayerId = useRoomStore((s) => s.myPlayerId);
  const room = useRoomStore((s) => s.room);

  if (!gameState) return null;

  return (
    <AldeiaContext.Provider
      value={{ pub: gameState.publicState as AldeiaPublicState, priv: privateState, myPlayerId, room }}
    >
      {children}
    </AldeiaContext.Provider>
  );
}

export function useAldeia(): AldeiaContextValue {
  const ctx = useContext(AldeiaContext);
  if (!ctx) throw new Error('useAldeia must be inside AldeiaProvider');
  return ctx;
}
