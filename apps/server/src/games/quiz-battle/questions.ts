export interface Question {
  id: string;
  text: string;
  options: string[];
  correctIndex: number;
  category: string;
  difficulty: 'easy' | 'medium' | 'hard';
}

export const QUESTIONS: Question[] = [
  // Geography
  {
    id: 'q1',
    text: 'Qual é a capital de Portugal?',
    options: ['Porto', 'Lisboa', 'Coimbra', 'Braga'],
    correctIndex: 1,
    category: 'Geografia',
    difficulty: 'easy',
  },
  {
    id: 'q2',
    text: 'Qual é o maior oceano do mundo?',
    options: ['Atlântico', 'Índico', 'Ártico', 'Pacífico'],
    correctIndex: 3,
    category: 'Geografia',
    difficulty: 'easy',
  },
  {
    id: 'q3',
    text: 'Em que continente fica o Egito?',
    options: ['Ásia', 'Europa', 'África', 'América'],
    correctIndex: 2,
    category: 'Geografia',
    difficulty: 'easy',
  },
  {
    id: 'q4',
    text: 'Qual é o país mais populoso do mundo?',
    options: ['Índia', 'EUA', 'Brasil', 'China'],
    correctIndex: 0,
    category: 'Geografia',
    difficulty: 'medium',
  },
  {
    id: 'q5',
    text: 'Qual é o rio com o maior volume de água do mundo?',
    options: ['Amazonas', 'Nilo', 'Yangtzé', 'Mississippi'],
    correctIndex: 0,
    category: 'Geografia',
    difficulty: 'medium',
  },
  // Science
  {
    id: 'q6',
    text: 'Quantos planetas existem no Sistema Solar?',
    options: ['7', '8', '9', '10'],
    correctIndex: 1,
    category: 'Ciência',
    difficulty: 'easy',
  },
  {
    id: 'q7',
    text: 'Qual é o símbolo químico do ouro?',
    options: ['Go', 'Ag', 'Au', 'Or'],
    correctIndex: 2,
    category: 'Ciência',
    difficulty: 'medium',
  },
  {
    id: 'q8',
    text: 'Qual é a velocidade aproximada da luz, em km/s?',
    options: ['30 mil', '150 mil', '300 mil', '1 milhão'],
    correctIndex: 2,
    category: 'Ciência',
    difficulty: 'hard',
  },
  {
    id: 'q9',
    text: 'Qual gás é mais abundante na atmosfera terrestre?',
    options: ['Oxigênio', 'Gás carbônico', 'Hidrogênio', 'Nitrogênio'],
    correctIndex: 3,
    category: 'Ciência',
    difficulty: 'medium',
  },
  {
    id: 'q10',
    text: 'Quem formulou a teoria da relatividade?',
    options: ['Newton', 'Einstein', 'Hawking', 'Bohr'],
    correctIndex: 1,
    category: 'Ciência',
    difficulty: 'easy',
  },
  // Pop Culture
  {
    id: 'q11',
    text: 'Quantas Joias do Infinito existem no universo Marvel?',
    options: ['5', '6', '7', '8'],
    correctIndex: 1,
    category: 'Cultura Pop',
    difficulty: 'easy',
  },
  {
    id: 'q12',
    text: 'Qual é o nome do mago em "O Senhor dos Anéis"?',
    options: ['Saruman', 'Radagast', 'Gandalf', 'Dumbledore'],
    correctIndex: 2,
    category: 'Cultura Pop',
    difficulty: 'easy',
  },
  {
    id: 'q13',
    text: 'Em que ano foi lançado o primeiro iPhone?',
    options: ['2005', '2006', '2007', '2008'],
    correctIndex: 2,
    category: 'Tecnologia',
    difficulty: 'medium',
  },
  {
    id: 'q14',
    text: 'Em qual esporte se rebate uma peteca com raquete?',
    options: ['Squash', 'Badminton', 'Tênis de mesa', 'Pickleball'],
    correctIndex: 1,
    category: 'Esporte',
    difficulty: 'easy',
  },
  {
    id: 'q15',
    text: 'Quantos lados tem um hexágono?',
    options: ['5', '7', '8', '6'],
    correctIndex: 3,
    category: 'Matemática',
    difficulty: 'easy',
  },
  {
    id: 'q16',
    text: 'Qual metal é líquido em temperatura ambiente?',
    options: ['Lítio', 'Mercúrio', 'Chumbo', 'Alumínio'],
    correctIndex: 1,
    category: 'Ciência',
    difficulty: 'medium',
  },
  {
    id: 'q17',
    text: 'Qual cidade sediou os Jogos Olímpicos de 2024?',
    options: ['Tóquio', 'Los Angeles', 'Paris', 'Londres'],
    correctIndex: 2,
    category: 'Esporte',
    difficulty: 'easy',
  },
  {
    id: 'q18',
    text: 'Quem pintou a "Mona Lisa"?',
    options: ['Michelangelo', 'Rafael', 'Leonardo da Vinci', 'Botticelli'],
    correctIndex: 2,
    category: 'Arte',
    difficulty: 'easy',
  },
  {
    id: 'q19',
    text: 'Qual é o osso mais longo do corpo humano?',
    options: ['Húmero', 'Fêmur', 'Tíbia', 'Rádio'],
    correctIndex: 1,
    category: 'Ciência',
    difficulty: 'medium',
  },
  {
    id: 'q20',
    text: 'Quantas teclas tem um piano padrão?',
    options: ['76', '82', '88', '92'],
    correctIndex: 2,
    category: 'Música',
    difficulty: 'medium',
  },
];

export function shuffleQuestions(count: number): Question[] {
  const shuffled = [...QUESTIONS];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j]!, shuffled[i]!];
  }
  return shuffled.slice(0, Math.min(count, shuffled.length));
}
