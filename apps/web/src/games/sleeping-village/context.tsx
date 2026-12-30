import { createContext, useContext, type ReactNode } from 'react';
import { useRoomStore } from '../../stores/room.store.ts';
import type { SleepingVillagePublicState, SleepingVillagePrivateState } from '../../types/sleeping-village.ts';
import type { RoomPublicState } from '@tv-party-games/shared';

interface SleepingVillageContextValue {
  pub: SleepingVillagePublicState;
  priv: SleepingVillagePrivateState | null;
  myPlayerId: string | null;
  room: RoomPublicState | null;
}

const SleepingVillageContext = createContext<SleepingVillageContextValue | null>(null);

export function SleepingVillageProvider({ children }: { children: ReactNode }) {
  const gameState = useRoomStore((s) => s.gameState);
  const privateState = useRoomStore((s) => s.privateState) as SleepingVillagePrivateState | null;
  const myPlayerId = useRoomStore((s) => s.myPlayerId);
  const room = useRoomStore((s) => s.room);

  if (!gameState) return null;

  return (
    <SleepingVillageContext.Provider
      value={{ pub: gameState.publicState as SleepingVillagePublicState, priv: privateState, myPlayerId, room }}
    >
      {children}
    </SleepingVillageContext.Provider>
  );
}

export function useSleepingVillage(): SleepingVillageContextValue {
  const ctx = useContext(SleepingVillageContext);
  if (!ctx) throw new Error('useAldeia must be inside AldeiaProvider');
  return ctx;
}
