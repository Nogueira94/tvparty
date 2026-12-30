import type { TeamIndex, TeamScores } from '../theme/teams.ts';

export type Challenge =
  | { kind: 'encher'; line: number; tol: number; speed: number }
  | { kind: 'mosca'; hits: number; path: [number, number][]; hopMs: number }
  | { kind: 'garrafa'; count: number }
  | { kind: 'conta'; terms: number[]; options: number[] }
  | { kind: 'intruso'; cells: number; odd: number; twist: number }
  | { kind: 'mandou'; who: 'caneco' | 'garcom' }
  | { kind: 'quieto' }
  | { kind: 'sequencia'; spots: number[] }
  | { kind: 'brinde'; tol: number; swingMs: number }
  | { kind: 'limpar'; spots: number[] };
export type Kind = Challenge['kind'];

export interface Verdict {
  losers: string[];
  out: string[];
  back: string[];
  best: { id: string; ms: number } | null;
  forgiven: boolean;
}

export interface SaideiraPublicState {
  subPhase: 'times' | 'ordem' | 'valendo' | 'placar' | 'fim';
  mode: 'individual' | 'grupo';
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

export interface SaideiraPrivateState {
  napkinFrom: string | null;
  canThrow: boolean;
  aim: string | null;
  result: boolean | null;
}

/** What the bar shouts, and what it means. */
export const ORDERS: Record<Kind, { shout: string; how: string }> = {
  encher: { shout: 'Enche!', how: 'Segure o dedo e solte na linha' },
  mosca: { shout: 'Pega a mosca!', how: 'Toque nela antes que ela fuja' },
  garrafa: { shout: 'Abre!', how: 'Deslize o dedo para cima, com força' },
  conta: { shout: 'Fecha a conta!', how: 'Some e toque no total' },
  intruso: { shout: 'Acha o intruso!', how: 'Um dos copos é diferente' },
  mandou: { shout: 'O Caneco mandou…', how: 'Só obedeça ao Caneco. Se for o garçom, não toque!' },
  quieto: { shout: 'Não encosta!', how: 'Não toque na tela por nada neste mundo' },
  sequencia: { shout: 'Na ordem!', how: 'Toque nas bolachas: 1, 2, 3…' },
  brinde: { shout: 'Tim-tim!', how: 'Toque quando os copos se encontrarem' },
  limpar: { shout: 'Limpa isso!', how: 'Esfregue até a sujeira sumir' },
};
