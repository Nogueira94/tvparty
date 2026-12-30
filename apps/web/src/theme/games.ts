import type { MascoteAnimName } from '../shared/mascote/Mascote.tsx';
import type { SongName } from '../audio/songs.ts';

export interface GameTheme {
  color: string;
  tagline: string;
  steps: [string, string, string];
  pitch: string;                 // what Caneco says when the card is picked
  pitchAnim: MascoteAnimName;
  song: SongName;
}

export const GAME_ORDER = ['quiz-battle', 'perfil', 'mega-senha', 'guardanapo', 'tres-pistas', 'saideira', 'sai-um-chope', 'ta-quente', 'detetive', 'aldeia-dorme'];

export const GAME_THEME: Record<string, GameTheme> = {
  'quiz-battle': {
    color: '#FFB51F',
    tagline: 'Cultura geral contra o relógio',
    steps: ['Leia a pergunta na TV', 'Escolha o petisco certo no celular', 'Quanto mais rápido, mais pontos'],
    pitch: 'Quem sabe, sabe. Quem não sabe, chuta rápido!',
    pitchAnim: 'apontando_fala',
    song: 'quiz',
  },
  perfil: {
    color: '#4FD8E6',
    tagline: 'Dicas do vago ao óbvio',
    steps: ['As dicas aparecem uma a uma', 'Mande seu palpite quando quiser', 'Quanto antes acertar, melhor'],
    pitch: 'Pessoa, lugar, coisa ou ano? Eu já sei. Vocês, não.',
    pitchAnim: 'pensando',
    song: 'mystery',
  },
  'mega-senha': {
    color: '#8BE06A',
    tagline: 'Todo mundo contra o cofre',
    steps: ['O cofre esconde 4 tampinhas', 'Combinem em voz alta e mandem um palpite', 'Vocês têm 10 tentativas para abrir'],
    pitch: 'Aqui todo mundo ganha ou ninguém ganha. Conversem!',
    pitchAnim: 'explicando',
    song: 'puzzle',
  },
  detetive: {
    color: '#FF6B9A',
    tagline: 'Alguém aqui está mentindo',
    steps: ['Cada um recebe um papel secreto', 'O detetive interroga: só sim ou não', 'No fim, ele acusa um culpado'],
    pitch: 'Não fui eu. Mas também não digo quem foi.',
    pitchAnim: 'desafiando',
    song: 'mystery',
  },
  'tres-pistas': {
    color: '#FF9A66',
    tagline: 'De costas para a TV, contra o tempo',
    steps: ['Em dupla: um dá as pistas, o outro senta de costas', 'Pistas à vontade, uma palavra por vez', 'Quanto mais rápido acertar, mais pontos'],
    pitch: 'Pega uma cadeira! Alguém vai ficar de costas para mim.',
    pitchAnim: 'apresentando',
    song: 'show',
  },
  guardanapo: {
    color: '#6BA6FF',
    tagline: 'Desenhe no celular, adivinhe na TV',
    steps: ['Um desenha no celular, sem letras nem números', 'O desenho aparece aqui, ao vivo', 'Digite seu palpite: quem acerta antes ganha mais'],
    pitch: 'Tem guardanapo sobrando. Quem sabe desenhar? Ninguém? Perfeito.',
    pitchAnim: 'explicando',
    song: 'puzzle',
  },
  saideira: {
    color: '#FF7A6B',
    tagline: 'Desafios de segundos. Bobeou, secou!',
    steps: ['O bar grita uma ordem: obedeça no celular', 'Quem errar ou ficar por último perde um chope', 'Secou? Vire o Chato e atrapalhe a mesa'],
    pitch: 'Dedo esperto na mão! Quem bobear fica sem chope.',
    pitchAnim: 'empolgado',
    song: 'sprint',
  },
  'sai-um-chope': {
    color: '#FFE36B',
    tagline: 'O bar lotou. Grite seu pedido!',
    steps: ['Seu celular mostra um pedido: grite!', 'O botão dele está no celular de outra pessoa', 'Sirva todos antes que a paciência acabe'],
    pitch: 'Vizinho dormindo? Então este não. Aqui se grita!',
    pitchAnim: 'surpresa',
    song: 'baiao',
  },
  'ta-quente': {
    color: '#5FE0B0',
    tagline: 'Acerte a temperatura da dica',
    steps: ['Uma pessoa vê o ponto secreto e dá uma dica', 'Os outros marcam onde a dica fica no termômetro', 'Quanto mais perto do ponto, mais pontos'],
    pitch: 'Pizza fria: gostosa ou horrível? Vamos descobrir quem pensa igual.',
    pitchAnim: 'pensando',
    song: 'show',
  },
  'aldeia-dorme': {
    color: '#A79BFF',
    tagline: 'Tem lobo no meio da aldeia',
    steps: ['Cada um recebe um papel secreto', 'De noite os lobos atacam, eu narro tudo', 'De dia a aldeia vota em quem sai'],
    pitch: 'Eu conto a história. Vocês tentam sair vivos dela.',
    pitchAnim: 'surpresa',
    song: 'mystery',
  },
};

export const themeFor = (id: string | null | undefined): GameTheme =>
  GAME_THEME[id ?? ''] ?? GAME_THEME['quiz-battle']!;
