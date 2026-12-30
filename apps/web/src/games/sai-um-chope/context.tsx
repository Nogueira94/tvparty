import { createContext, useContext, type ReactNode } from 'react';
import { useRoomStore } from '../../stores/room.store.ts';
import type { ChopePublicState, ChopePrivateState } from '../../types/sai-um-chope.ts';
import type { RoomPublicState } from '@tv-party-games/shared';

interface ChopeContextValue {
  pub: ChopePublicState;
  priv: ChopePrivateState | null;
  myPlayerId: string | null;
  room: RoomPublicState | null;
}

const ChopeContext = createContext<ChopeContextValue | null>(null);

export function ChopeProvider({ children }: { children: ReactNode }) {
  const gameState = useRoomStore((s) => s.gameState);
  const privateState = useRoomStore((s) => s.privateState) as ChopePrivateState | null;
  const myPlayerId = useRoomStore((s) => s.myPlayerId);
  const room = useRoomStore((s) => s.room);

  if (!gameState) return null;

  return (
    <ChopeContext.Provider
      value={{ pub: gameState.publicState as ChopePublicState, priv: privateState, myPlayerId, room }}
    >
      {children}
    </ChopeContext.Provider>
  );
}

export function useChope(): ChopeContextValue {
  const ctx = useContext(ChopeContext);
  if (!ctx) throw new Error('useChope must be inside ChopeProvider');
  return ctx;
}
