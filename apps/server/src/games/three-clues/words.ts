import { isText } from '../../content/deck.js';
import type { Deck } from '../../content/deck.js';

/** Things everybody in Brazil can picture, and that three single words can point at. */
const WORDS = `
praia sorvete futebol cachorro gato churrasco carnaval violão bicicleta guarda-chuva
aniversário casamento escola professor médico dentista bombeiro policial cozinheiro pescador
avião navio trem ônibus foguete semáforo elevador escada ponte castelo
geladeira fogão televisão celular computador ventilador chuveiro espelho travesseiro cobertor
banana melancia abacaxi morango limão manga coco uva laranja maracujá
feijoada pizza brigadeiro coxinha pipoca chocolate café queijo pastel hambúrguer
elefante girafa macaco jacaré tubarão baleia papagaio tartaruga borboleta formiga
leão cavalo galinha pinguim coruja abelha aranha cobra sapo coelho
chuva neve arco-íris relâmpago vulcão deserto floresta cachoeira ilha montanha
lua sol estrela planeta nuvem vento fogo gelo areia oceano
relógio óculos chapéu sapato gravata mochila carteira anel biquíni pijama
martelo tesoura agulha vassoura balde escova sabonete toalha pente perfume
piano bateria sanfona pandeiro microfone palco cinema teatro circo museu
palhaço mágico pirata fantasma vampiro múmia robô princesa dragão sereia
presente balão vela bolo brinde férias viagem hotel passaporte mapa
hospital farmácia padaria mercado banco igreja biblioteca aeroporto cemitério prisão
sono sonho risada beijo abraço saudade medo segredo mentira preguiça
dinheiro loteria emprego chefe reunião greve eleição jornal novela propaganda
bola goleiro juiz medalha piscina surfe corrida xadrez baralho dominó
gripe injeção vacina dente barba bigode tatuagem cabelo umbigo sovaco
bebê avó gêmeos vizinho noiva padre rainha soldado astronauta detetive
chave cadeado tijolo telhado janela garagem jardim piquenique barraca fogueira
`.trim().split(/\s+/);

const PHRASES = [
  'mandioca', 'tangerina', 'geleia', 'pernilongo', 'pão de queijo', 'cachorro-quente', 'fogos de artifício',
  'papel higiênico', 'Papai Noel', 'controle remoto', 'vaso sanitário', 'dor de cabeça', 'festa junina', 'pé de moleque', 'guarda-roupa',
  'cafuné', 'caipirinha', 'farofa', 'rodízio', 'chinelo', 'samba', 'capivara', 'tucano', 'jangada', 'berimbau', 'pamonha', 'açaí', 'tapioca',
  'fila', 'trânsito', 'pedágio', 'feriado', 'ressaca', 'fofoca', 'vergonha', 'coragem', 'silêncio', 'segunda-feira', 'despertador', 'senha',
];

export const secretWords: string[] = [...WORDS, ...PHRASES];

export const cluesDeck: Deck<string> = {
  id: 'three-clues',
  starter: secretWords,
  min: 100, // a long match in a big table
  key: (word) => word,
  read: (x) => (isText(x, 22) ? x : null),
};
