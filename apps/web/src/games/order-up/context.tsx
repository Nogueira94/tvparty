import { createContext, useContext, type ReactNode } from 'react';
import { useRoomStore } from '../../stores/room.store.ts';
import type { OrderUpPublicState, OrderUpPrivateState } from '../../types/order-up.ts';
import type { RoomPublicState } from '@tv-party-games/shared';

interface OrderUpContextValue {
  pub: OrderUpPublicState;
  priv: OrderUpPrivateState | null;
  myPlayerId: string | null;
  room: RoomPublicState | null;
}

const OrderUpContext = createContext<OrderUpContextValue | null>(null);

export function OrderUpProvider({ children }: { children: ReactNode }) {
  const gameState = useRoomStore((s) => s.gameState);
  const privateState = useRoomStore((s) => s.privateState) as OrderUpPrivateState | null;
  const myPlayerId = useRoomStore((s) => s.myPlayerId);
  const room = useRoomStore((s) => s.room);

  if (!gameState) return null;

  return (
    <OrderUpContext.Provider
      value={{ pub: gameState.publicState as OrderUpPublicState, priv: privateState, myPlayerId, room }}
    >
      {children}
    </OrderUpContext.Provider>
  );
}

export function useOrderUp(): OrderUpContextValue {
  const ctx = useContext(OrderUpContext);
  if (!ctx) throw new Error('useChope must be inside ChopeProvider');
  return ctx;
}
