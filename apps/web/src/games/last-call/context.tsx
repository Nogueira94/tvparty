import { createContext, useContext, type ReactNode } from 'react';
import { useRoomStore } from '../../stores/room.store.ts';
import type { LastCallPublicState, LastCallPrivateState } from '../../types/last-call.ts';
import type { RoomPublicState } from '@tv-party-games/shared';

interface LastCallContextValue {
  pub: LastCallPublicState;
  priv: LastCallPrivateState | null;
  myPlayerId: string | null;
  room: RoomPublicState | null;
}

const LastCallContext = createContext<LastCallContextValue | null>(null);

export function LastCallProvider({ children }: { children: ReactNode }) {
  const gameState = useRoomStore((s) => s.gameState);
  const privateState = useRoomStore((s) => s.privateState) as LastCallPrivateState | null;
  const myPlayerId = useRoomStore((s) => s.myPlayerId);
  const room = useRoomStore((s) => s.room);

  if (!gameState) return null;

  return (
    <LastCallContext.Provider
      value={{ pub: gameState.publicState as LastCallPublicState, priv: privateState, myPlayerId, room }}
    >
      {children}
    </LastCallContext.Provider>
  );
}

export function useLastCall(): LastCallContextValue {
  const ctx = useContext(LastCallContext);
  if (!ctx) throw new Error('useSaideira must be inside SaideiraProvider');
  return ctx;
}
