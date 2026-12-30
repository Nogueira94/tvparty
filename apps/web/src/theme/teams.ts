export type TeamIndex = 0 | 1;

export const TEAMS = [
  { name: 'Time do Chope', short: 'Chope', color: '#FFB51F', snack: 0 },
  { name: 'Time do Petisco', short: 'Petisco', color: '#FF8FB4', snack: 1 },
] as const;

export type TeamScores = [{ ids: string[]; score: number }, { ids: string[]; score: number }];
export const bestTeam = (teams: TeamScores): TeamIndex | null => (teams[0].score === teams[1].score ? null : teams[0].score > teams[1].score ? 0 : 1);

/** How the phone tells a player what became of their team. */
export function teamEnding(teams: TeamScores, playerId: string): { title: string; detail: string } {
  const mine = teams[0].ids.includes(playerId) ? 0 : 1;
  const best = bestTeam(teams);
  return {
    title: best === null ? 'Deu empate!' : best === mine ? 'Seu time ganhou!' : 'Seu time perdeu',
    detail: `${TEAMS[0].short} ${teams[0].score} × ${teams[1].score} ${TEAMS[1].short}`,
  };
}
