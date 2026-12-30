import type { FeedItem } from '../../types/sai-um-chope.ts';

/** The gossip of the counter. */
export function feedLine(f: FeedItem, nameOf: (id: string | null) => string): { text: string; good: boolean } {
  const who = nameOf(f.byId), item = f.item?.toLowerCase() ?? '';
  switch (f.kind) {
    case 'servido': return { good: true, text: `${who} serviu ${item}` };
    case 'errado': return { good: false, text: `Ninguém pediu ${item}, ${who}!` };
    case 'perdido': return { good: false, text: `Foi embora sem ${item}` };
    case 'brinde': return { good: true, text: 'Brinde perfeito! A excursão pagou bem' };
    case 'debandada': return { good: false, text: 'A excursão cansou e foi para o bar ao lado' };
    case 'fechou': return { good: false, text: 'Acabou a paciência!' };
    case 'troca': return { good: true, text: 'Trocou o turno: olhe seus botões!' };
  }
}
