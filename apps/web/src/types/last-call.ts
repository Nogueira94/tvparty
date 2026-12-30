import type { TeamIndex, TeamScores } from '../theme/teams.ts';

export type Challenge =
  | { kind: 'fill'; line: number; tol: number; speed: number }
  | { kind: 'fly'; hits: number; path: [number, number][]; hopMs: number }
  | { kind: 'bottle'; count: number }
  | { kind: 'bill'; terms: number[]; options: number[] }
  | { kind: 'odd_one'; cells: number; odd: number; twist: number }
  | { kind: 'boss_says'; who: 'caneco' | 'waiter' }
  | { kind: 'hands_off' }
  | { kind: 'sequence'; spots: number[] }
  | { kind: 'toast'; tol: number; swingMs: number }
  | { kind: 'wipe'; spots: number[] };
export type Kind = Challenge['kind'];

export interface Verdict {
  losers: string[];
  out: string[];
  back: string[];
  best: { id: string; ms: number } | null;
  forgiven: boolean;
}

export interface LastCallPublicState {
  subPhase: 'teams' | 'order' | 'live' | 'verdict' | 'end';
  mode: 'individual' | 'group';
  round: number; // from 1
  totalRounds: number;
  no: number;
  kind: Kind | null;
  fresh: boolean;
  challenge: Challenge | null;
  maxLives: number;
  lives: Record<string, number> | null; // individual only
  teams: TeamScores | null;             // group only
  pools: [number, number] | null;
  poolMax: [number, number] | null;
  doneIds: string[];
  thrown: { from: string; to: string }[];
  verdict: Verdict | null;
  champions: string[];
  wonBy: TeamIndex | null;
  points: Record<string, number>;
  timeLeftMs: number;
  totalTimeMs: number;
}

export interface LastCallPrivateState {
  napkinFrom: string | null;
  canThrow: boolean;
  aim: string | null;
  result: boolean | null;
}

/** What the bar shouts, and what it means. */
export const ORDERS: Record<Kind, { shout: string; how: string }> = {
  fill: { shout: 'Enche!', how: 'Segure o dedo e solte na linha' },
  fly: { shout: 'Pega a mosca!', how: 'Toque nela antes que ela fuja' },
  bottle: { shout: 'Abre!', how: 'Deslize o dedo para cima, com força' },
  bill: { shout: 'Fecha a conta!', how: 'Some e toque no total' },
  odd_one: { shout: 'Acha o intruso!', how: 'Um dos copos é diferente' },
  boss_says: { shout: 'O Caneco mandou…', how: 'Só obedeça ao Caneco. Se for o garçom, não toque!' },
  hands_off: { shout: 'Não encosta!', how: 'Não toque na tela por nada neste mundo' },
  sequence: { shout: 'Na ordem!', how: 'Toque nas bolachas: 1, 2, 3…' },
  toast: { shout: 'Tim-tim!', how: 'Toque quando os copos se encontrarem' },
  wipe: { shout: 'Limpa isso!', how: 'Esfregue até a sujeira sumir' },
};
