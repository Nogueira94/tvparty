import type { GameDefinition, GameInfo } from '@tv-party-games/shared';
import { quizBattleDefinition } from './quiz-battle/definition.js';
import { megaSenhaDefinition } from './mega-senha/definition.js';
import { perfilDefinition } from './perfil/definition.js';
import { detetiveDefinition } from './detetive/definition.js';
import { tresPistasDefinition } from './tres-pistas/definition.js';
import { guardanapoDefinition } from './guardanapo/definition.js';
import { saideiraDefinition } from './saideira/definition.js';
import { saiUmChopeDefinition } from './sai-um-chope/definition.js';
import { taQuenteDefinition } from './ta-quente/definition.js';
import { aldeiaDormeDefinition } from './aldeia-dorme/definition.js';

const games: GameDefinition[] = [
  quizBattleDefinition as GameDefinition,
  megaSenhaDefinition as GameDefinition,
  perfilDefinition as GameDefinition,
  detetiveDefinition as GameDefinition,
  tresPistasDefinition as GameDefinition,
  guardanapoDefinition as GameDefinition,
  saideiraDefinition as GameDefinition,
  saiUmChopeDefinition as GameDefinition,
  taQuenteDefinition as GameDefinition,
  aldeiaDormeDefinition as GameDefinition,
];

export const gameRegistry = new Map<string, GameDefinition>(
  games.map((g) => [g.info.id, g])
);

export const gameInfoList: GameInfo[] = games.map((g) => g.info);
