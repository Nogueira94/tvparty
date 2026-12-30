import { createContext, useContext, type ReactNode } from 'react';
import { useRoomStore } from '../../stores/room.store.ts';
import type { NapkinDrawPublicState, NapkinDrawPrivateState } from '../../types/napkin-draw.ts';
import type { RoomPublicState } from '@tv-party-games/shared';

interface NapkinDrawContextValue {
  pub: NapkinDrawPublicState;
  priv: NapkinDrawPrivateState | null;
  myPlayerId: string | null;
  room: RoomPublicState | null;
}

const NapkinDrawContext = createContext<NapkinDrawContextValue | null>(null);

export function NapkinDrawProvider({ children }: { children: ReactNode }) {
  const gameState = useRoomStore((s) => s.gameState);
  const privateState = useRoomStore((s) => s.privateState) as NapkinDrawPrivateState | null;
  const myPlayerId = useRoomStore((s) => s.myPlayerId);
  const room = useRoomStore((s) => s.room);

  if (!gameState) return null;

  return (
    <NapkinDrawContext.Provider
      value={{ pub: gameState.publicState as NapkinDrawPublicState, priv: privateState, myPlayerId, room }}
    >
      {children}
    </NapkinDrawContext.Provider>
  );
}

export function useNapkinDraw(): NapkinDrawContextValue {
  const ctx = useContext(NapkinDrawContext);
  if (!ctx) throw new Error('useGuardanapo must be inside GuardanapoProvider');
  return ctx;
}
