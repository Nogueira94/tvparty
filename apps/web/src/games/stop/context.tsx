import { createContext, useContext, type ReactNode } from 'react';
import type { Player, StopPrivateState, StopPublicState } from '@tv-party-games/shared';
import { useRoomStore } from '../../stores/room.store.ts';

interface StopContextValue { pub: StopPublicState; priv: StopPrivateState | null; me: string; players: Player[] }

const StopContext = createContext<StopContextValue | null>(null);

export function StopProvider({ children }: { children: ReactNode }) {
  const gameState = useRoomStore((s) => s.gameState);
  const priv = useRoomStore((s) => s.privateState) as StopPrivateState | null;
  const me = useRoomStore((s) => s.myPlayerId) ?? '';
  const players = useRoomStore((s) => s.room?.players) ?? [];
  if (!gameState) return null;
  return <StopContext.Provider value={{ pub: gameState.publicState as StopPublicState, priv, me, players }}>{children}</StopContext.Provider>;
}

export function useStop(): StopContextValue {
  const ctx = useContext(StopContext);
  if (!ctx) throw new Error('useStop must be inside StopProvider');
  return ctx;
}

/** "Ana, Zé e mais 3", in the order they wrote. */
export function namesOf(ids: readonly string[], players: readonly Player[], most = 2): string {
  const names = ids.map((id) => players.find((p) => p.id === id)?.name ?? 'Alguém');
  if (names.length > most + 1) return `${names.slice(0, most).join(', ')} e mais ${names.length - most}`;
  return names.length > 1 ? `${names.slice(0, -1).join(', ')} e ${names[names.length - 1]}` : (names[0] ?? '');
}
