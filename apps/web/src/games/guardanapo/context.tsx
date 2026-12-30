import { createContext, useContext, type ReactNode } from 'react';
import { useRoomStore } from '../../stores/room.store.ts';
import type { GuardanapoPublicState, GuardanapoPrivateState } from '../../types/guardanapo.ts';
import type { RoomPublicState } from '@tv-party-games/shared';

interface GuardanapoContextValue {
  pub: GuardanapoPublicState;
  priv: GuardanapoPrivateState | null;
  myPlayerId: string | null;
  room: RoomPublicState | null;
}

const GuardanapoContext = createContext<GuardanapoContextValue | null>(null);

export function GuardanapoProvider({ children }: { children: ReactNode }) {
  const gameState = useRoomStore((s) => s.gameState);
  const privateState = useRoomStore((s) => s.privateState) as GuardanapoPrivateState | null;
  const myPlayerId = useRoomStore((s) => s.myPlayerId);
  const room = useRoomStore((s) => s.room);

  if (!gameState) return null;

  return (
    <GuardanapoContext.Provider
      value={{ pub: gameState.publicState as GuardanapoPublicState, priv: privateState, myPlayerId, room }}
    >
      {children}
    </GuardanapoContext.Provider>
  );
}

export function useGuardanapo(): GuardanapoContextValue {
  const ctx = useContext(GuardanapoContext);
  if (!ctx) throw new Error('useGuardanapo must be inside GuardanapoProvider');
  return ctx;
}
