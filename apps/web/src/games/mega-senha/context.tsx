import { createContext, useContext, type ReactNode } from 'react';
import { useRoomStore } from '../../stores/room.store.ts';
import type { MegaSenhaPublicState, MegaSenhaPrivateState } from '../../types/mega-senha.ts';
import type { RoomPublicState } from '@tv-party-games/shared';

interface MegaSenhaContextValue {
  pub: MegaSenhaPublicState;
  priv: MegaSenhaPrivateState | null;
  myPlayerId: string | null;
  room: RoomPublicState | null;
}

const MegaSenhaContext = createContext<MegaSenhaContextValue | null>(null);

export function MegaSenhaProvider({ children }: { children: ReactNode }) {
  const gameState = useRoomStore((s) => s.gameState);
  const privateState = useRoomStore((s) => s.privateState) as MegaSenhaPrivateState | null;
  const myPlayerId = useRoomStore((s) => s.myPlayerId);
  const room = useRoomStore((s) => s.room);

  if (!gameState) return null;

  return (
    <MegaSenhaContext.Provider
      value={{ pub: gameState.publicState as MegaSenhaPublicState, priv: privateState, myPlayerId, room }}
    >
      {children}
    </MegaSenhaContext.Provider>
  );
}

export function useMegaSenha(): MegaSenhaContextValue {
  const ctx = useContext(MegaSenhaContext);
  if (!ctx) throw new Error('useMegaSenha must be inside MegaSenhaProvider');
  return ctx;
}
