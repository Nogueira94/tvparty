import type { GameOverPayload } from '@tv-party-games/shared';
import { Podium } from './Podium.tsx';
import { TeamsFinal } from './Teams.tsx';
import { teamEnding } from '../../theme/teams.ts';
import type { TeamScores } from '../../theme/teams.ts';

/** Games that can be played alone or in teams end one way or the other. */
export function TeamsOrPodium({ over, counter }: { over: GameOverPayload; counter: number }) {
  const { teams } = over.publicState as { teams: TeamScores | null };
  if (teams) return <TeamsFinal teams={teams} players={over.players} counter={counter} />;
  return (over.players[0]?.score ?? 0) > 0 ? <Podium players={over.players} counter={counter} />
    : <h1 className="extrude absolute inset-x-0 top-[22rem] text-center font-display text-8xl">Ninguém fez pontos</h1>;
}

export function teamsPhoneFinal(over: GameOverPayload, playerId: string): { title: string; detail: string } | undefined {
  const { teams } = over.publicState as { teams: TeamScores | null };
  return teams ? teamEnding(teams, playerId) : undefined;
}
