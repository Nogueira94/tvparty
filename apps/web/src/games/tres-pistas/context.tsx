import { createContext, useContext, type ReactNode } from 'react';
import { useRoomStore } from '../../stores/room.store.ts';
import type { TresPistasPublicState, TresPistasPrivateState } from '../../types/tres-pistas.ts';
import type { RoomPublicState } from '@tv-party-games/shared';

interface TresPistasContextValue {
  pub: TresPistasPublicState;
  priv: TresPistasPrivateState | null;
  myPlayerId: string | null;
  room: RoomPublicState | null;
}

const TresPistasContext = createContext<TresPistasContextValue | null>(null);

export function TresPistasProvider({ children }: { children: ReactNode }) {
  const gameState = useRoomStore((s) => s.gameState);
  const privateState = useRoomStore((s) => s.privateState) as TresPistasPrivateState | null;
  const myPlayerId = useRoomStore((s) => s.myPlayerId);
  const room = useRoomStore((s) => s.room);

  if (!gameState) return null;

  return (
    <TresPistasContext.Provider
      value={{ pub: gameState.publicState as TresPistasPublicState, priv: privateState, myPlayerId, room }}
    >
      {children}
    </TresPistasContext.Provider>
  );
}

export function useTresPistas(): TresPistasContextValue {
  const ctx = useContext(TresPistasContext);
  if (!ctx) throw new Error('useTresPistas must be inside TresPistasProvider');
  return ctx;
}
