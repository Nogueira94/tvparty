export type AvatarId =
  | 'beer'
  | 'pizza'
  | 'rocket'
  | 'star'
  | 'ghost'
  | 'crown'
  | 'fire'
  | 'lightning'
  | 'diamond'
  | 'skull'
  | 'rainbow'
  | 'mushroom';

export interface Avatar {
  id: AvatarId;
  label: string;
}

export const AVATARS: Avatar[] = [
  { id: 'beer', label: 'Barman' },
  { id: 'pizza', label: 'Chef' },
  { id: 'rocket', label: 'Astronauta' },
  { id: 'star', label: 'Feiticeiro' },
  { id: 'ghost', label: 'Fantasma' },
  { id: 'crown', label: 'Rei' },
  { id: 'fire', label: 'Dragão' },
  { id: 'lightning', label: 'Ninja' },
  { id: 'diamond', label: 'Minerador' },
  { id: 'skull', label: 'Pirata' },
  { id: 'rainbow', label: 'Unicórnio' },
  { id: 'mushroom', label: 'Cogumelo' },
];

export interface Player {
  id: string;
  name: string;
  avatarId: AvatarId;
  score: number;       // points in the current game
  wins: number;        // games won tonight (kept between games)
  connected: boolean;
  isHost: boolean;
  joinedAt: number;
}

export interface PlayerAction {
  playerId: string;
  type: string;
  payload: unknown;
  timestamp: number;
}
