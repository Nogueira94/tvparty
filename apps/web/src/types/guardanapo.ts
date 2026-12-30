import type { TeamIndex } from '../theme/teams.ts';

export type GuardanapoSubPhase = 'times' | 'escolha' | 'desenho' | 'fim';
export interface Hit { id: string; points: number }

export interface GuardanapoPublicState {
  subPhase: GuardanapoSubPhase;
  mode: 'individual' | 'grupo';
  turn: number; // from 0
  totalTurns: number;
  teams: [{ ids: string[]; score: number }, { ids: string[]; score: number }] | null; // group only
  scores: Record<string, number> | null; // individual only
  drawerId: string | null;
  drawerName: string | null;
  turnTeam: TeamIndex | null;
  category: string | null;  // unknown while they choose among several
  mask: string | null;      // the word with "_" for the letters nobody knows yet
  word: string | null;      // only when the turn is over
  hits: Hit[];              // in the order they got it
  guessers: number;
  wrong: { n: number; id: string; text: string }[]; // the latest misses, oldest first
  drawerPoints: number;
  teamPoints: [number, number] | null; // this turn, group only
  counted: number;          // how many guesses count for each team
  skipped: boolean;
  timeLeftMs: number;
  totalTimeMs: number;
}

export interface GuardanapoPrivateState {
  words: { text: string; category: string }[] | null;
  word: string | null;
  lastGuess: { n: number; text: string; close: boolean } | null;
}

/** In teams, only the first hits of each side add up. */
export function counts(pub: GuardanapoPublicState, id: string): boolean {
  if (!pub.teams) return true;
  const mates = pub.teams.find((t) => t.ids.includes(id))?.ids ?? [];
  return pub.hits.filter((h) => mates.includes(h.id)).findIndex((h) => h.id === id) < pub.counted;
}

export const DRAW_CATEGORIES = [
  { id: undefined, label: 'Misturadas' }, { id: 'animais', label: 'Animais' }, { id: 'comida', label: 'Comes e bebes' }, { id: 'objetos', label: 'Objetos' }, { id: 'lugares', label: 'Lugares' },
  { id: 'profissoes', label: 'Profissões' }, { id: 'acoes', label: 'Ações' }, { id: 'cinema', label: 'Filmes e desenhos' }, { id: 'esportes', label: 'Esportes e jogos' }, { id: 'brasil', label: 'Coisas do Brasil' },
] as const;
