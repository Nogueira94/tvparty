export type SleepingVillageRole = 'villager' | 'wolf' | 'hunter' | 'seer' | 'fool';
export type SleepingVillageTeam = 'village' | 'wolves' | 'fool';

export type SleepingVillageSubPhase =
  | 'roles'    // everybody looks at their role
  | 'night'     // everybody alive picks someone; only the wolves' pick kills
  | 'spirits' // the dead answer the fortune teller
  | 'announcement'   // the TV tells what happened
  | 'hunter'   // the dying hunter may take someone along
  | 'debate'
  | 'voting'
  | 'end';

export type SleepingVillageCause = 'wolves' | 'vote' | 'shot';

export interface SleepingVillageFace { id: string; name: string; role: SleepingVillageRole }

export interface SleepingVillageNews {
  cause: SleepingVillageCause;
  victim: SleepingVillageFace | null; // null = nobody died
  gone: SleepingVillageFace[];        // left the table for good
  votes: Record<string, string | null> | null; // voter → target, only after a vote
}

export interface SleepingVillagePublicState {
  subPhase: SleepingVillageSubPhase;
  night: number;
  aliveIds: string[];
  dead: SleepingVillageFace[]; // in the order they fell; their roles are known to all
  counts: Record<SleepingVillageRole, number>; // how the roles were dealt
  doneIds: string[]; // acted, ready or voted in this phase
  hunterId: string | null;
  news: SleepingVillageNews | null;
  winner: SleepingVillageTeam | null;
  everyone: SleepingVillageFace[] | null; // only at the end
  timeLeftMs: number;
  totalTimeMs: number;
}

export interface SleepingVillageReading { targetId: string; targetName: string; yes: number; no: number }

export interface SleepingVillagePrivateState {
  myRole: SleepingVillageRole | null;
  alive: boolean;
  pack: string[];                          // the other wolves, for a wolf
  packPicks: Record<string, string>;       // what they are choosing tonight
  myPick: string | null | undefined;       // null = "nobody" in the vote
  canAct: boolean;
  readings: SleepingVillageReading[];               // fortune teller only
  spiritQuestion: { targetId: string | null; targetName: string | null } | null; // the dead only
  myAnswer: boolean | null;
  allRoles: Record<string, SleepingVillageRole> | null; // the dead see everything
}

export const ROLES: Record<SleepingVillageRole, { name: string; plural: string; color: string; team: SleepingVillageTeam; what: string }> = {
  villager: { name: 'Aldeão', plural: 'Aldeões', color: '#8BE06A', team: 'village', what: 'Descubra os lobos e vote para expulsar.' },
  wolf: { name: 'Lobo', plural: 'Lobos', color: '#FF8A72', team: 'wolves', what: 'À noite, escolha quem morre. De dia, disfarce.' },
  hunter: { name: 'Caçador', plural: 'Caçadores', color: '#FFB51F', team: 'village', what: 'Se você morrer, pode levar alguém junto.' },
  seer: { name: 'Cartomante', plural: 'Cartomantes', color: '#C9B3EE', team: 'village', what: 'À noite, pergunte aos mortos se alguém é lobo. Eles podem mentir.' },
  fool: { name: 'Bobo da corte', plural: 'Bobos da corte', color: '#FF8FB4', team: 'fool', what: 'Faça a aldeia votar em você. Só assim você vence.' },
};

export const ROLE_ORDER: SleepingVillageRole[] = ['wolf', 'seer', 'hunter', 'fool', 'villager'];

export const WINNER_TITLE: Record<SleepingVillageTeam, string> = {
  village: 'A aldeia venceu!',
  wolves: 'Os lobos venceram!',
  fool: 'O bobo venceu!',
};
