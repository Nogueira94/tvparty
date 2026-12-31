import { isTexts } from '../../content/deck.js';
import type { Deck } from '../../content/deck.js';

/** Opposites with plenty of room for argument in between: [cold end, hot end]. */
export type Scale = readonly [string, string];
export const SCALES: readonly Scale[] = [
  ['Comida ruim', 'Comida boa'], ['Programa de pobre', 'Programa de rico'], ['Mico leve', 'Mudar de cidade'], ['Desculpa ruim', 'Desculpa perfeita'],
  ['Normal no primeiro encontro', 'Caso de polícia'], ['Superestimado', 'Injustiçado'], ['Inútil', 'Indispensável'], ['Coisa de criança', 'Coisa de adulto'],
  ['Barato', 'Caro'], ['Fácil de fazer', 'Impossível de fazer'], ['Dá sono', 'Dá medo'], ['Cheira mal', 'Cheira bem'],
  ['Silencioso', 'Barulhento'], ['Presente ruim', 'Presente inesquecível'], ['Fora de moda', 'Na moda'], ['Coisa de avó', 'Coisa de adolescente'],
  ['Emprego chato', 'Emprego dos sonhos'], ['Talento inútil', 'Talento incrível'], ['Animal fofo', 'Animal assustador'], ['Dá para perdoar', 'Imperdoável'],
  ['Azar', 'Sorte'], ['Lugar vazio', 'Lugar lotado'], ['Férias ruins', 'Férias perfeitas'], ['Música para dormir', 'Música para dançar'],
  ['Difícil de comer', 'Fácil de comer'], ['Come com a mão', 'Come com talher'], ['Leve', 'Pesado'], ['Macio', 'Duro'],
  ['Lento', 'Rápido'], ['Seco', 'Molhado'], ['Redondo', 'Pontudo'], ['Cabe no bolso', 'Não cabe em casa'],
  ['Invenção ruim', 'Invenção genial'], ['Vilão', 'Herói'], ['Filme para chorar', 'Filme para rir'], ['Triste', 'Engraçado'],
  ['Ninguém conhece', 'Todo mundo conhece'], ['Some em um dia', 'Dura para sempre'], ['Feio de propósito', 'Bonito sem querer'], ['Roupa de ficar em casa', 'Roupa de casamento'],
  ['Mentira boba', 'Mentira grave'], ['Cedo demais', 'Tarde demais'], ['Coisa de verão', 'Coisa de inverno'], ['Coisa de cidade grande', 'Coisa de interior'],
  ['Faz bem', 'Faz mal'], ['Pouca gente gosta', 'Todo mundo gosta'], ['Só com amigos', 'Só com a família'], ['Não vale a fila', 'Vale qualquer fila'],
  ['Conselho ruim', 'Conselho de ouro'], ['Dá preguiça', 'Dá energia'], ['Assunto de elevador', 'Assunto de madrugada'], ['Fica melhor frio', 'Fica melhor quente'],
  ['Doce', 'Salgado'], ['Sem graça', 'Apimentado'], ['Lanche', 'Banquete'], ['Tira-gosto fraco', 'Rei do boteco'],
  ['Esporte tranquilo', 'Esporte perigoso'], ['Brincadeira de criança', 'Esporte olímpico'], ['Hobby comum', 'Hobby esquisito'], ['Mania normal', 'Mania insuportável'],
  ['Vizinho dos sonhos', 'Vizinho dos infernos'], ['Visita rápida', 'Visita que não vai embora'], ['Barulho gostoso', 'Barulho irritante'], ['Cheiro de infância', 'Cheiro de escritório'],
  ['Trabalho de um dia', 'Trabalho de uma vida'], ['Todo mundo sabe fazer', 'Só especialista faz'], ['Não precisa de coragem', 'Precisa de muita coragem'], ['Superpoder fraco', 'Superpoder forte'],
  ['Perderia fácil', 'Venceria um urso'], ['Bom para cachorro', 'Bom para gato'], ['Só de dia', 'Só de noite'], ['Natureza', 'Tecnologia'],
  ['Antigo', 'Moderno'], ['Brega', 'Chique'], ['Micareta', 'Biblioteca'], ['Vergonha alheia', 'Orgulho nacional'],
  ['Faria de graça', 'Nem por um milhão'], ['Segredo bobo', 'Segredo de Estado'], ['Susto pequeno', 'Trauma'], ['Promessa que ninguém cumpre', 'Promessa sagrada'],
  ['Pior dia da semana', 'Melhor dia da semana'], ['Deixa para depois', 'Resolve agora'], ['Papo furado', 'Papo sério'], ['Quase ninguém usa', 'Todo mundo usa todo dia'],
  ['Guarda na gaveta', 'Pendura na parede'], ['Primeiro a acabar na festa', 'Último a acabar na festa'], ['Não leva para a praia', 'Leva para a praia'], ['Não leva para a ilha deserta', 'Leva para a ilha deserta'],
  ['Defeito perdoável', 'Fim de namoro'], ['Elogio fraco', 'Elogio que derrete'], ['Chega cedo', 'Chega atrasado'], ['Dança bem', 'Dança mal'],
  ['Ruim de limpar', 'Fácil de limpar'], ['Quebra fácil', 'Não quebra nunca'], ['Coisa de quem acorda cedo', 'Coisa de quem vira a noite'], ['Ganha pouco', 'Ganha muito'],
  ['Melhor sozinho', 'Melhor com a turma'], ['Pouco brasileiro', 'Brasileiro demais'], ['Carnaval calmo', 'Carnaval inesquecível'], ['Churrasco triste', 'Churrasco lendário'],
];

export const scalesDeck: Deck<Scale> = {
  id: 'hot-or-cold',
  starter: SCALES,
  min: 40, // two turns each in a table of twenty
  key: ([cold, hot]) => `${cold} / ${hot}`,
  read: (x) => (isTexts(x, 32) && x.length === 2 ? [x[0]!, x[1]!] : null),
};
