import { createContext, useContext, type ReactNode } from 'react';
import { useRoomStore } from '../../stores/room.store.ts';
import type { PowderKegPublicState, PowderKegPrivateState } from '@tv-party-games/shared';
import type { RoomPublicState } from '@tv-party-games/shared';

interface PowderKegContextValue {
  pub: PowderKegPublicState;
  priv: PowderKegPrivateState | null;
  myPlayerId: string | null;
  room: RoomPublicState | null;
}

const PowderKegContext = createContext<PowderKegContextValue | null>(null);

export function PowderKegProvider({ children }: { children: ReactNode }) {
  const gameState = useRoomStore((s) => s.gameState);
  const privateState = useRoomStore((s) => s.privateState) as PowderKegPrivateState | null;
  const myPlayerId = useRoomStore((s) => s.myPlayerId);
  const room = useRoomStore((s) => s.room);

  if (!gameState) return null;

  return (
    <PowderKegContext.Provider
      value={{ pub: gameState.publicState as PowderKegPublicState, priv: privateState, myPlayerId, room }}
    >
      {children}
    </PowderKegContext.Provider>
  );
}

export function usePowderKeg(): PowderKegContextValue {
  const ctx = useContext(PowderKegContext);
  if (!ctx) throw new Error('usePowderKeg must be inside PowderKegProvider');
  return ctx;
}
