import { createContext, useContext, type ReactNode } from 'react';
import { useRoomStore } from '../../stores/room.store.ts';
import type { PerfilPublicState, PerfilPrivateState } from '../../types/perfil.ts';
import type { RoomPublicState } from '@tv-party-games/shared';

interface PerfilContextValue {
  pub: PerfilPublicState;
  priv: PerfilPrivateState | null;
  myPlayerId: string | null;
  room: RoomPublicState | null;
}

const PerfilContext = createContext<PerfilContextValue | null>(null);

export function PerfilProvider({ children }: { children: ReactNode }) {
  const gameState = useRoomStore((s) => s.gameState);
  const privateState = useRoomStore((s) => s.privateState) as PerfilPrivateState | null;
  const myPlayerId = useRoomStore((s) => s.myPlayerId);
  const room = useRoomStore((s) => s.room);

  if (!gameState) return null;

  return (
    <PerfilContext.Provider
      value={{ pub: gameState.publicState as PerfilPublicState, priv: privateState, myPlayerId, room }}
    >
      {children}
    </PerfilContext.Provider>
  );
}

export function usePerfil(): PerfilContextValue {
  const ctx = useContext(PerfilContext);
  if (!ctx) throw new Error('usePerfil must be inside PerfilProvider');
  return ctx;
}
