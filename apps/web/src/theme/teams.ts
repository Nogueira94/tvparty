export type TeamIndex = 0 | 1;

export const TEAMS = [
  { name: 'Time do Chope', short: 'Chope', color: '#FFB51F', snack: 0 },
  { name: 'Time do Petisco', short: 'Petisco', color: '#FF8FB4', snack: 1 },
  { name: 'Time da Sardinha', short: 'Sardinha', color: '#4FD8E6', snack: 2 }, // only where three teams fit
] as const;
export const teamAt = (t: number) => TEAMS[t % TEAMS.length]!;

interface TeamScore { ids: string[]; score: number }
export type TeamScores = [TeamScore, TeamScore, ...TeamScore[]];
export const teamOf = (teams: TeamScores, playerId: string): number => teams.findIndex((t) => t.ids.includes(playerId));

/** `null` when two teams or more share the first place. */
export function bestTeam(teams: TeamScores): number | null {
  const top = Math.max(...teams.map((t) => t.score)), first = teams.filter((t) => t.score === top);
  return first.length === 1 ? teams.indexOf(first[0]!) : null;
}

/** How the phone tells a player what became of their team. */
export function teamEnding(teams: TeamScores, playerId: string): { title: string; detail: string } {
  const mine = teamOf(teams, playerId), best = bestTeam(teams), top = Math.max(...teams.map((t) => t.score));
  return {
    title: mine >= 0 && teams[mine]!.score < top ? 'Seu time perdeu' : best === null ? 'Deu empate!' : 'Seu time ganhou!',
    detail: teams.length > 2 ? teams.map((t, i) => `${teamAt(i).short} ${t.score}`).join(', ')
      : `${TEAMS[0].short} ${teams[0].score} × ${teams[1].score} ${TEAMS[1].short}`,
  };
}
