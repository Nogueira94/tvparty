/** Powder Keg: names on the barrel and in the manual, and what travels to the TV and to the phones. */

export type KegTeamSize = 'pairs' | 'trios';
export type ModuleKind = 'hoses' | 'taps' | 'valve' | 'labels' | 'lights';

export const MODULE_NAMES: Record<ModuleKind, string> = { hoses: 'Mangueiras', taps: 'Torneiras', valve: 'Válvula', labels: 'Rótulos', lights: 'Luzes' };

/** Hoses use all five; lamps and lights, the first four. */
export const KEG_COLORS = [
  { name: 'vermelha', plural: 'vermelhas' }, { name: 'azul', plural: 'azuis' }, { name: 'amarela', plural: 'amarelas' }, { name: 'verde', plural: 'verdes' }, { name: 'branca', plural: 'brancas' },
] as const;
export const LAMPS = 4;

/** In pairs that are easy to mix up when shouted. */
export const TAP_PAIRS = [['Clara', 'Clarinha'], ['Escura', 'Escurinha'], ['Gelada', 'Geladinha'], ['Forte', 'Fortinha'], ['Amarga', 'Amarguinha'], ['Trincando', 'Trincada']] as const;

export const VALVE_LIQUIDS = ['Gás', 'Gelo'] as const;
/** The dial goes from 1 to this and starts over. */
export const DIAL_MAX = 6;
export const DIAL_STEP_MS = 1_200;
/** How long to hold before the lamp comes on. */
export const LAMP_MS = 1_000;

/** Drawn in the web app, in the same order. */
export const LABEL_NAMES = [
  'caneca feliz', 'caneca triste', 'peixe', 'espinha de peixe', 'garrafa com olho', 'garrafa com coração', 'banquinho', 'mesa', 'espiral', 'caracol', 'chave', 'saca-rolhas', 'coroa de cabeça para baixo', 'cogumelo', 'polvo', 'cacto',
] as const;

// ─── What the person at the barrel sees ──────────────────────────────────────

export type ModuleView = { solved: boolean } & (
  | { kind: 'hoses'; hoses: number[] }
  | { kind: 'taps'; taps: string[]; pressure: number; open: number[] }
  | { kind: 'valve'; liquid: number; lamp: number | null }  // the lamp only while it is held
  | { kind: 'labels'; labels: number[]; pressed: number[] }
  | { kind: 'lights'; flashes: number[]; typed: number; stage: number; stages: number } // only the lights of this stage
);

// ─── What the person with the manual reads ───────────────────────────────────

export type ManualPage =
  | { kind: 'hoses'; rules: { n: number; text: string }[]; of: number }
  | { kind: 'taps'; names: { n: number; name: string }[]; of: number; below: number; lowGoesDown: boolean }
  | { kind: 'valve'; rows: { lamp: number; at: number[] }[] } // one number per liquid
  | { kind: 'labels'; columns: number[][] }
  | { kind: 'lights'; rows: { from: number; to: number }[] };

export interface PowderKegPrivateState {
  role: 'barrel' | 'manual' | 'both' | null;
  modules: ModuleView[];              // empty without the barrel
  pages: ManualPage[];                // empty without the manual
  solved: ModuleKind[];               // so the reader can tick pages off
  half: { part: 1 | 2; otherId: string } | null; // trios: who has the rest of every page
}

// ─── What everybody sees ─────────────────────────────────────────────────────

export type PowderKegSubPhase =
  | 'teams'  // who plays with whom
  | 'intro'  // who does what in this round
  | 'live'
  | 'end';

export interface PublicKeg {
  ids: string[];
  score: number;
  gained: number;             // in this round, once it is over
  barrelId: string | null;
  manualIds: string[];
  done: number;
  errors: number;
  leftMs: number;             // on the fuse, not on the clock: it burns at `speed`
  speed: number;
  waiting: boolean;           // the fuse stopped for somebody without signal
  state: 'lit' | 'disarmed' | 'boom';
}

export interface KegNews { n: number; team: number; kind: 'solved' | 'error' | 'boom' | 'disarmed'; module: ModuleKind | null; byId: string | null }

export interface PowderKegPublicState {
  subPhase: PowderKegSubPhase;
  mode: KegTeamSize;
  round: number; // from 1
  totalRounds: number;
  kinds: ModuleKind[];        // on every barrel of this round
  teams: PublicKeg[];
  fuseMs: number;
  winner: number | null;      // the team, once the round is over
  wonBy: 'disarmed' | 'standing' | null;
  news: KegNews[];            // oldest first
  timeLeftMs: number;         // of the drawing of teams and of the introduction
  totalTimeMs: number;
}

export const MAX_ERRORS = 3;
