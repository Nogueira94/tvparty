export type AldeiaRole = 'aldeao' | 'lobo' | 'cacador' | 'cartomante' | 'bobo';
export type AldeiaTeam = 'aldeia' | 'lobos' | 'bobo';

export type AldeiaSubPhase =
  | 'papeis'    // everybody looks at their role
  | 'noite'     // everybody alive picks someone; only the wolves' pick kills
  | 'espiritos' // the dead answer the fortune teller
  | 'anuncio'   // the TV tells what happened
  | 'cacador'   // the dying hunter may take someone along
  | 'debate'
  | 'votacao'
  | 'fim';

export type AldeiaCause = 'lobos' | 'voto' | 'tiro';

export interface AldeiaFace { id: string; name: string; role: AldeiaRole }

export interface AldeiaNews {
  cause: AldeiaCause;
  victim: AldeiaFace | null; // null = nobody died
  gone: AldeiaFace[];        // left the table for good
  votes: Record<string, string | null> | null; // voter → target, only after a vote
}

export interface AldeiaPublicState {
  subPhase: AldeiaSubPhase;
  night: number;
  aliveIds: string[];
  dead: AldeiaFace[]; // in the order they fell; their roles are known to all
  counts: Record<AldeiaRole, number>; // how the roles were dealt
  doneIds: string[]; // acted, ready or voted in this phase
  hunterId: string | null;
  news: AldeiaNews | null;
  winner: AldeiaTeam | null;
  everyone: AldeiaFace[] | null; // only at the end
  timeLeftMs: number;
  totalTimeMs: number;
}

export interface AldeiaReading { targetId: string; targetName: string; yes: number; no: number }

export interface AldeiaPrivateState {
  myRole: AldeiaRole | null;
  alive: boolean;
  pack: string[];                          // the other wolves, for a wolf
  packPicks: Record<string, string>;       // what they are choosing tonight
  myPick: string | null | undefined;       // null = "ninguém" in the vote
  canAct: boolean;
  readings: AldeiaReading[];               // fortune teller only
  spiritQuestion: { targetId: string | null; targetName: string | null } | null; // the dead only
  myAnswer: boolean | null;
  allRoles: Record<string, AldeiaRole> | null; // the dead see everything
}

export const ROLES: Record<AldeiaRole, { name: string; plural: string; color: string; team: AldeiaTeam; what: string }> = {
  aldeao: { name: 'Aldeão', plural: 'Aldeões', color: '#8BE06A', team: 'aldeia', what: 'Descubra os lobos e vote para expulsar.' },
  lobo: { name: 'Lobo', plural: 'Lobos', color: '#FF8A72', team: 'lobos', what: 'À noite, escolha quem morre. De dia, disfarce.' },
  cacador: { name: 'Caçador', plural: 'Caçadores', color: '#FFB51F', team: 'aldeia', what: 'Se você morrer, pode levar alguém junto.' },
  cartomante: { name: 'Cartomante', plural: 'Cartomantes', color: '#C9B3EE', team: 'aldeia', what: 'À noite, pergunte aos mortos se alguém é lobo. Eles podem mentir.' },
  bobo: { name: 'Bobo da corte', plural: 'Bobos da corte', color: '#FF8FB4', team: 'bobo', what: 'Seu plano é morrer. Se conseguir, você vence.' },
};

export const ROLE_ORDER: AldeiaRole[] = ['lobo', 'cartomante', 'cacador', 'bobo', 'aldeao'];

export const WINNER_TITLE: Record<AldeiaTeam, string> = {
  aldeia: 'A aldeia venceu!',
  lobos: 'Os lobos venceram!',
  bobo: 'O bobo venceu!',
};
