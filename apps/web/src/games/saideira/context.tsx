import { createContext, useContext, type ReactNode } from 'react';
import { useRoomStore } from '../../stores/room.store.ts';
import type { SaideiraPublicState, SaideiraPrivateState } from '../../types/saideira.ts';
import type { RoomPublicState } from '@tv-party-games/shared';

interface SaideiraContextValue {
  pub: SaideiraPublicState;
  priv: SaideiraPrivateState | null;
  myPlayerId: string | null;
  room: RoomPublicState | null;
}

const SaideiraContext = createContext<SaideiraContextValue | null>(null);

export function SaideiraProvider({ children }: { children: ReactNode }) {
  const gameState = useRoomStore((s) => s.gameState);
  const privateState = useRoomStore((s) => s.privateState) as SaideiraPrivateState | null;
  const myPlayerId = useRoomStore((s) => s.myPlayerId);
  const room = useRoomStore((s) => s.room);

  if (!gameState) return null;

  return (
    <SaideiraContext.Provider
      value={{ pub: gameState.publicState as SaideiraPublicState, priv: privateState, myPlayerId, room }}
    >
      {children}
    </SaideiraContext.Provider>
  );
}

export function useSaideira(): SaideiraContextValue {
  const ctx = useContext(SaideiraContext);
  if (!ctx) throw new Error('useSaideira must be inside SaideiraProvider');
  return ctx;
}
