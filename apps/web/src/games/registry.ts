import type { ComponentType } from 'react';
import type { GameOverPayload } from '@tv-party-games/shared';
import { QuizBattleTVWrapper, QuizBattleMobileWrapper } from './quiz-battle/index.tsx';
import { CodeBreakerTVWrapper, CodeBreakerMobileWrapper } from './code-breaker/index.tsx';
import { ProfileTVWrapper, ProfileMobileWrapper } from './profile/index.tsx';
import { DetectiveTVWrapper, DetectiveMobileWrapper } from './detective/index.tsx';
import { ThreeCluesTVWrapper, ThreeCluesMobileWrapper } from './three-clues/index.tsx';
import { ThreeCluesFinal, threeCluesPhoneFinal } from './three-clues/Final.tsx';
import { NapkinDrawTVWrapper, NapkinDrawMobileWrapper } from './napkin-draw/index.tsx';
import { NapkinDrawFinal, napkinDrawPhoneFinal } from './napkin-draw/Final.tsx';
import { LastCallTVWrapper, LastCallMobileWrapper } from './last-call/index.tsx';
import { OrderUpTVWrapper, OrderUpMobileWrapper } from './order-up/index.tsx';
import { OrderUpFinal, orderUpPhoneFinal } from './order-up/Final.tsx';
import { HotOrColdTVWrapper, HotOrColdMobileWrapper } from './hot-or-cold/index.tsx';
import { TeamsOrPodium, teamsPhoneFinal } from '../tv/components/TeamsOrPodium.tsx';
import { PowderKegTVWrapper, PowderKegMobileWrapper } from './powder-keg/index.tsx';
import { StopTVWrapper, StopMobileWrapper } from './stop/index.tsx';
import { SleepingVillageTVWrapper, SleepingVillageMobileWrapper } from './sleeping-village/index.tsx';
import { SleepingVillageFinal, villagePhoneFinal } from './sleeping-village/Final.tsx';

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
  'code-breaker': { TV: CodeBreakerTVWrapper, Mobile: CodeBreakerMobileWrapper, ownResult: true },
  'profile': { TV: ProfileTVWrapper, Mobile: ProfileMobileWrapper },
  'detective': { TV: DetectiveTVWrapper, Mobile: DetectiveMobileWrapper },
  'three-clues': { TV: ThreeCluesTVWrapper, Mobile: ThreeCluesMobileWrapper, ownResult: true, Final: ThreeCluesFinal, phoneFinal: threeCluesPhoneFinal },
  'napkin-draw': { TV: NapkinDrawTVWrapper, Mobile: NapkinDrawMobileWrapper, ownResult: true, Final: NapkinDrawFinal, phoneFinal: napkinDrawPhoneFinal },
  'last-call': { TV: LastCallTVWrapper, Mobile: LastCallMobileWrapper, ownResult: true, Final: TeamsOrPodium, phoneFinal: teamsPhoneFinal },
  'order-up': { TV: OrderUpTVWrapper, Mobile: OrderUpMobileWrapper, ownResult: true, Final: OrderUpFinal, phoneFinal: orderUpPhoneFinal },
  'hot-or-cold': { TV: HotOrColdTVWrapper, Mobile: HotOrColdMobileWrapper, ownResult: true, Final: TeamsOrPodium, phoneFinal: teamsPhoneFinal },
  'powder-keg': { TV: PowderKegTVWrapper, Mobile: PowderKegMobileWrapper, ownResult: true, Final: TeamsOrPodium, phoneFinal: teamsPhoneFinal },
  'stop': { TV: StopTVWrapper, Mobile: StopMobileWrapper, ownResult: true },
  'sleeping-village': { TV: SleepingVillageTVWrapper, Mobile: SleepingVillageMobileWrapper, ownResult: true, Final: SleepingVillageFinal, phoneFinal: villagePhoneFinal },
};
