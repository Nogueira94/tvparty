import type { FeedItem } from '../../types/order-up.ts';

/** The gossip of the counter. */
export function feedLine(f: FeedItem, nameOf: (id: string | null) => string): { text: string; good: boolean } {
  const who = nameOf(f.byId), item = f.item?.toLowerCase() ?? '';
  switch (f.kind) {
    case 'served': return { good: true, text: `${who} serviu ${item}` };
    case 'wrong': return { good: false, text: `Ninguém pediu ${item}, ${who}!` };
    case 'lost': return { good: false, text: `Foi embora sem ${item}` };
    case 'toast': return { good: true, text: 'Brinde perfeito! A excursão pagou bem' };
    case 'walkout': return { good: false, text: 'A excursão cansou e foi para o bar ao lado' };
    case 'closed': return { good: false, text: 'Acabou a paciência!' };
    case 'swap': return { good: true, text: 'Trocou o turno: olhe seus botões!' };
  }
}
