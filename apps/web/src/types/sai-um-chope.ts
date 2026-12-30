export type Twist = 'luz' | 'troca' | 'excursao' | 'indeciso';
export type FeedKind = 'servido' | 'errado' | 'perdido' | 'brinde' | 'debandada' | 'fechou' | 'troca';
export interface FeedItem { n: number; bar: 0 | 1; kind: FeedKind; byId: string | null; item: string | null }
export interface PublicOrder { id: number; holderId: string; face: number; leftMs: number; ttl: number }

export interface PublicBar {
  ids: string[];
  score: number;
  served: number;
  lost: number;
  patience: number;
  maxPatience: number;
  closedMs: number;
  toast: { leftMs: number; totalMs: number; readyIds: string[] } | null;
  orders: PublicOrder[];
}

export interface ChopePublicState {
  subPhase: 'times' | 'turno' | 'valendo' | 'fim';
  mode: 'junto' | 'rivais';
  turno: number; // from 1
  totalTurnos: number;
  twists: Twist[];
  bars: PublicBar[];
  feed: FeedItem[]; // oldest first
  closed: boolean;
  timeLeftMs: number;
  totalTimeMs: number;
}

export interface ChopePrivateState {
  order: { id: number; item: number; leftMs: number; ttl: number; changed: boolean } | null;
  buttons: number[];
  frozenMs: number;
}

export const TWISTS: Record<Twist, { title: string; how: string }> = {
  luz: { title: 'Acabou a luz!', how: 'Os botões ficam sem nome. Olhe bem o desenho.' },
  troca: { title: 'Troca de turno!', how: 'No meio do turno, os botões mudam de celular.' },
  excursao: { title: 'Lá vem excursão!', how: 'Quando ela chegar, todos brindam ao mesmo tempo.' },
  indeciso: { title: 'Clientes indecisos!', how: 'Seu pedido pode mudar no meio. Grite de novo.' },
};
