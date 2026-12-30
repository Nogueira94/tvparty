import { createContext, useContext, type ReactNode } from 'react';
import { useRoomStore } from '../../stores/room.store.ts';
import type { TaQuentePublicState, TaQuentePrivateState } from '../../types/ta-quente.ts';
import type { RoomPublicState } from '@tv-party-games/shared';

interface TaQuenteContextValue {
  pub: TaQuentePublicState;
  priv: TaQuentePrivateState | null;
  myPlayerId: string | null;
  room: RoomPublicState | null;
}

const TaQuenteContext = createContext<TaQuenteContextValue | null>(null);

export function TaQuenteProvider({ children }: { children: ReactNode }) {
  const gameState = useRoomStore((s) => s.gameState);
  const privateState = useRoomStore((s) => s.privateState) as TaQuentePrivateState | null;
  const myPlayerId = useRoomStore((s) => s.myPlayerId);
  const room = useRoomStore((s) => s.room);

  if (!gameState) return null;

  return (
    <TaQuenteContext.Provider
      value={{ pub: gameState.publicState as TaQuentePublicState, priv: privateState, myPlayerId, room }}
    >
      {children}
    </TaQuenteContext.Provider>
  );
}

export function useTaQuente(): TaQuenteContextValue {
  const ctx = useContext(TaQuenteContext);
  if (!ctx) throw new Error('useTaQuente must be inside TaQuenteProvider');
  return ctx;
}
