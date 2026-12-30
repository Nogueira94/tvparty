import { createContext, useContext, type ReactNode } from 'react';
import { useRoomStore } from '../../stores/room.store.ts';
import type { HotOrColdPublicState, HotOrColdPrivateState } from '../../types/hot-or-cold.ts';
import type { RoomPublicState } from '@tv-party-games/shared';

interface HotOrColdContextValue {
  pub: HotOrColdPublicState;
  priv: HotOrColdPrivateState | null;
  myPlayerId: string | null;
  room: RoomPublicState | null;
}

const HotOrColdContext = createContext<HotOrColdContextValue | null>(null);

export function HotOrColdProvider({ children }: { children: ReactNode }) {
  const gameState = useRoomStore((s) => s.gameState);
  const privateState = useRoomStore((s) => s.privateState) as HotOrColdPrivateState | null;
  const myPlayerId = useRoomStore((s) => s.myPlayerId);
  const room = useRoomStore((s) => s.room);

  if (!gameState) return null;

  return (
    <HotOrColdContext.Provider
      value={{ pub: gameState.publicState as HotOrColdPublicState, priv: privateState, myPlayerId, room }}
    >
      {children}
    </HotOrColdContext.Provider>
  );
}

export function useHotOrCold(): HotOrColdContextValue {
  const ctx = useContext(HotOrColdContext);
  if (!ctx) throw new Error('useTaQuente must be inside TaQuenteProvider');
  return ctx;
}
