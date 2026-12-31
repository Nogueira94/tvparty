/** Stop: the themes, how an answer has to start, and what travels to the TV and to the phones. */

/** `title`: in these an article is part of the name, so both it and the word after it can be the first letter. */
export const STOP_THEMES = [
  { id: 'names', name: 'Nome próprio', hint: 'nome de gente' },
  { id: 'animals', name: 'Animal', hint: 'bicho de qualquer tamanho' },
  { id: 'places', name: 'CEP', hint: 'cidade, estado ou país' },
  { id: 'foods', name: 'Alimento', hint: 'fruta, legume, verdura…' },
  { id: 'objects', name: 'Objeto', hint: 'algo que dá para pegar' },
  { id: 'colors', name: 'Cor', hint: 'vale tom de tinta' },
  { id: 'jobs', name: 'Profissão', hint: 'quem trabalha com isso' },
  { id: 'transport', name: 'Meio de transporte', hint: 'leva gente ou carga' },
  { id: 'sports', name: 'Esporte ou time', hint: 'vale time de qualquer lugar', title: true },
  { id: 'screen', name: 'Filme, série ou desenho', hint: 'qualquer coisa de tela', title: true },
  { id: 'music', name: 'Banda, cantor ou música', hint: 'vale qualquer estilo', title: true },
  { id: 'cars', name: 'Carro', hint: 'marca ou modelo' },
] as const;

export type StopThemeId = (typeof STOP_THEMES)[number]['id'];
export interface StopTheme { id: StopThemeId; name: string; hint: string; title?: boolean }

export const stopTheme = (id: StopThemeId): StopTheme => STOP_THEMES.find((t) => t.id === id)!;

export const STOP_MAX_ANSWER = 40;
/** The most answers in one accusation. */
export const STOP_MAX_ACCUSED = 6;

const ARTICLE = /^(o|a|os|as|the) +(?=\S)/;

/** No capitals, accents or punctuation, one space between words. */
export const stopPlain = (text: string): string => text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
export const withoutArticle = (plain: string): string => plain.replace(ARTICLE, '');

export function startsWithLetter(text: string, letter: string, theme: StopThemeId): boolean {
  const plain = stopPlain(text), l = letter.toLowerCase();
  return withoutArticle(plain).startsWith(l) || (!!stopTheme(theme).title && plain.startsWith(l));
}

// ─── What everybody sees ─────────────────────────────────────────────────────

export type StopSubPhase =
  | 'spin'      // the theme is known, the letter is not
  | 'writing'
  | 'review'    // every answer on the TV; TROLLOU or PRÓXIMO
  | 'accusing'  // somebody pressed TROLLOU and is choosing
  | 'voting'    // the table judges one answer
  | 'verdict'   // and this is what it said
  | 'over';     // points

/** Everybody who wrote the same thing. */
export interface StopCard {
  id: number;
  text: string;
  also: string[];         // other spellings taken for the same
  ids: string[];
  points: number;         // for each of them
  guilty: boolean | null; // null until it is judged
}

export interface StopTrial {
  byId: string;
  picked: number[];        // cards, in the order they are judged
  at: number;              // which of them is being judged
  votedIds: string[];
  need: number;            // votes to condemn
  result: { yes: number; no: number } | null; // only once it is over: `no` includes who did not vote
}

export interface StopPublicState {
  subPhase: StopSubPhase;
  round: number;
  totalRounds: number;
  theme: StopThemeId;
  letter: string | null;     // null while it spins
  doneIds: string[];         // who has finished writing, or has pressed PRÓXIMO
  present: number;
  cards: StopCard[] | null;  // null until everybody has written
  blankIds: string[];
  ideas: string[];           // what it could have been, when somebody left it blank
  trial: StopTrial | null;
  timeLeftMs: number;
  totalTimeMs: number;
}

export interface StopPrivateState {
  answer: string;        // as typed so far
  done: boolean;
  canAccuse: boolean;
  vote: boolean | null;  // on the answer being judged
}
