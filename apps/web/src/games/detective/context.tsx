import { createContext, useContext, type ReactNode } from 'react';
import { useRoomStore } from '../../stores/room.store.ts';
import type { DetectivePublicState, DetectivePrivateState } from '../../types/detective.ts';
import type { RoomPublicState } from '@tv-party-games/shared';

interface DetectiveContextValue {
  pub: DetectivePublicState;
  priv: DetectivePrivateState | null;
  myPlayerId: string | null;
  room: RoomPublicState | null;
}

const DetectiveContext = createContext<DetectiveContextValue | null>(null);

export function DetectiveProvider({ children }: { children: ReactNode }) {
  const gameState = useRoomStore((s) => s.gameState);
  const privateState = useRoomStore((s) => s.privateState) as DetectivePrivateState | null;
  const myPlayerId = useRoomStore((s) => s.myPlayerId);
  const room = useRoomStore((s) => s.room);

  if (!gameState) return null;

  return (
    <DetectiveContext.Provider
      value={{ pub: gameState.publicState as DetectivePublicState, priv: privateState, myPlayerId, room }}
    >
      {children}
    </DetectiveContext.Provider>
  );
}

export function useDetective(): DetectiveContextValue {
  const ctx = useContext(DetectiveContext);
  if (!ctx) throw new Error('useDetetive must be inside DetetiveProvider');
  return ctx;
}
