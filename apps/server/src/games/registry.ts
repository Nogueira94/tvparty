import type { GameDefinition, GameInfo } from '@tv-party-games/shared';
import { quizBattleDefinition } from './quiz-battle/definition.js';
import { codeBreakerDefinition } from './code-breaker/definition.js';
import { profileDefinition } from './profile/definition.js';
import { detectiveDefinition } from './detective/definition.js';
import { threeCluesDefinition } from './three-clues/definition.js';
import { napkinDrawDefinition } from './napkin-draw/definition.js';
import { lastCallDefinition } from './last-call/definition.js';
import { orderUpDefinition } from './order-up/definition.js';
import { hotOrColdDefinition } from './hot-or-cold/definition.js';
import { powderKegDefinition } from './powder-keg/definition.js';
import { stopDefinition } from './stop/definition.js';
import { sleepingVillageDefinition } from './sleeping-village/definition.js';

const games: GameDefinition[] = [
  quizBattleDefinition as GameDefinition,
  codeBreakerDefinition as GameDefinition,
  profileDefinition as GameDefinition,
  detectiveDefinition as GameDefinition,
  threeCluesDefinition as GameDefinition,
  napkinDrawDefinition as GameDefinition,
  lastCallDefinition as GameDefinition,
  orderUpDefinition as GameDefinition,
  hotOrColdDefinition as GameDefinition,
  powderKegDefinition as GameDefinition,
  stopDefinition as GameDefinition,
  sleepingVillageDefinition as GameDefinition,
];

export const gameRegistry = new Map<string, GameDefinition>(
  games.map((g) => [g.info.id, g])
);

export const gameInfoList: GameInfo[] = games.map((g) => g.info);
