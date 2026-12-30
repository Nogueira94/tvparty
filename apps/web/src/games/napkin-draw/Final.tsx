import type { GameOverPayload } from '@tv-party-games/shared';
import { Podium } from '../../tv/components/Podium.tsx';
import { TeamsFinal } from '../../tv/components/Teams.tsx';
import { teamEnding } from '../../theme/teams.ts';
import type { NapkinDrawPublicState } from '../../types/napkin-draw.ts';

export function NapkinDrawFinal({ over, counter }: { over: GameOverPayload; counter: number }) {
  const { teams } = over.publicState as NapkinDrawPublicState;
  if (teams) return <TeamsFinal teams={teams} players={over.players} counter={counter} />;
  return (over.players[0]?.score ?? 0) > 0 ? <Podium narrow players={over.players} counter={counter} />
    : <h1 className="extrude absolute inset-x-0 top-[22rem] text-center font-display text-8xl">Ninguém fez pontos</h1>;
}

export function napkinDrawPhoneFinal(over: GameOverPayload, playerId: string): { title: string; detail: string } | undefined {
  const { teams } = over.publicState as NapkinDrawPublicState;
  return teams ? teamEnding(teams, playerId) : undefined;
}
