import type { ComponentType } from 'react';
import type { GameOverPayload } from '@tv-party-games/shared';
import { QuizBattleTVWrapper, QuizBattleMobileWrapper } from './quiz-battle/index.tsx';
import { MegaSenhaTVWrapper, MegaSenhaMobileWrapper } from './mega-senha/index.tsx';
import { PerfilTVWrapper, PerfilMobileWrapper } from './perfil/index.tsx';
import { DetetiveTVWrapper, DetetiveMobileWrapper } from './detetive/index.tsx';
import { TresPistasTVWrapper, TresPistasMobileWrapper } from './tres-pistas/index.tsx';
import { TresPistasFinal, tresPistasPhoneFinal } from './tres-pistas/Final.tsx';
import { GuardanapoTVWrapper, GuardanapoMobileWrapper } from './guardanapo/index.tsx';
import { GuardanapoFinal, guardanapoPhoneFinal } from './guardanapo/Final.tsx';
import { SaideiraTVWrapper, SaideiraMobileWrapper } from './saideira/index.tsx';
import { ChopeTVWrapper, ChopeMobileWrapper } from './sai-um-chope/index.tsx';
import { ChopeFinal, chopePhoneFinal } from './sai-um-chope/Final.tsx';
import { TaQuenteTVWrapper, TaQuenteMobileWrapper } from './ta-quente/index.tsx';
import { TeamsOrPodium, teamsPhoneFinal } from '../tv/components/TeamsOrPodium.tsx';
import { AldeiaTVWrapper, AldeiaMobileWrapper } from './aldeia-dorme/index.tsx';
import { AldeiaFinal, aldeiaPhoneFinal } from './aldeia-dorme/Final.tsx';

export interface WebGame {
  TV: ComponentType;
  Mobile: ComponentType;
  /** The phone keeps showing the game itself after a round instead of the shared result screen. */
  ownResult?: boolean;
  /** Games won by a side, not by a person, tell the ending in their own words. */
  Final?: ComponentType<{ over: GameOverPayload; counter: number }>;
  phoneFinal?: (over: GameOverPayload, playerId: string) => { title: string; detail: string } | undefined;
}

export const webGameRegistry: Record<string, WebGame> = {
  'quiz-battle': { TV: QuizBattleTVWrapper, Mobile: QuizBattleMobileWrapper },
  'mega-senha': { TV: MegaSenhaTVWrapper, Mobile: MegaSenhaMobileWrapper, ownResult: true },
  'perfil': { TV: PerfilTVWrapper, Mobile: PerfilMobileWrapper },
  'detetive': { TV: DetetiveTVWrapper, Mobile: DetetiveMobileWrapper },
  'tres-pistas': { TV: TresPistasTVWrapper, Mobile: TresPistasMobileWrapper, ownResult: true, Final: TresPistasFinal, phoneFinal: tresPistasPhoneFinal },
  'guardanapo': { TV: GuardanapoTVWrapper, Mobile: GuardanapoMobileWrapper, ownResult: true, Final: GuardanapoFinal, phoneFinal: guardanapoPhoneFinal },
  'saideira': { TV: SaideiraTVWrapper, Mobile: SaideiraMobileWrapper, ownResult: true, Final: TeamsOrPodium, phoneFinal: teamsPhoneFinal },
  'sai-um-chope': { TV: ChopeTVWrapper, Mobile: ChopeMobileWrapper, ownResult: true, Final: ChopeFinal, phoneFinal: chopePhoneFinal },
  'ta-quente': { TV: TaQuenteTVWrapper, Mobile: TaQuenteMobileWrapper, ownResult: true, Final: TeamsOrPodium, phoneFinal: teamsPhoneFinal },
  'aldeia-dorme': { TV: AldeiaTVWrapper, Mobile: AldeiaMobileWrapper, ownResult: true, Final: AldeiaFinal, phoneFinal: aldeiaPhoneFinal },
};
