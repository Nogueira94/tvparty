export type TeamIndex = 0 | 1;
export interface Turn { drawerId: string; team: TeamIndex | null }

/** Everybody draws `times` times, never twice in a row (three people or more). */
export const soloSchedule = (order: string[], times: number): Turn[] =>
  Array.from({ length: order.length * times }, (_, i) => ({ drawerId: order[i % order.length]!, team: null }));

/** Teams alternate and draw equally often: in the smaller team somebody goes once more. */
export function groupSchedule(teams: [string[], string[]], times: number, first: TeamIndex): Turn[] {
  const laps = Math.max(teams[0].length, teams[1].length) * times;
  return Array.from({ length: laps }, (_, i) => ([first, 1 - first] as TeamIndex[]).map((team) => ({
    drawerId: teams[team][i % teams[team].length]!, team,
  }))).flat();
}
