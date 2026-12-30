import { createContext, useContext, type ReactNode } from 'react';
import { useRoomStore } from '../../stores/room.store.ts';
import type { ProfilePublicState, ProfilePrivateState } from '../../types/profile.ts';
import type { RoomPublicState } from '@tv-party-games/shared';

interface ProfileContextValue {
  pub: ProfilePublicState;
  priv: ProfilePrivateState | null;
  myPlayerId: string | null;
  room: RoomPublicState | null;
}

const ProfileContext = createContext<ProfileContextValue | null>(null);

export function ProfileProvider({ children }: { children: ReactNode }) {
  const gameState = useRoomStore((s) => s.gameState);
  const privateState = useRoomStore((s) => s.privateState) as ProfilePrivateState | null;
  const myPlayerId = useRoomStore((s) => s.myPlayerId);
  const room = useRoomStore((s) => s.room);

  if (!gameState) return null;

  return (
    <ProfileContext.Provider
      value={{ pub: gameState.publicState as ProfilePublicState, priv: privateState, myPlayerId, room }}
    >
      {children}
    </ProfileContext.Provider>
  );
}

export function useProfile(): ProfileContextValue {
  const ctx = useContext(ProfileContext);
  if (!ctx) throw new Error('usePerfil must be inside PerfilProvider');
  return ctx;
}
