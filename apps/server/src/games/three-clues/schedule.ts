import { shuffle } from '../text.js';

export type TeamIndex = 0 | 1;
export interface Pair { giverId: string; guesserId: string; team: TeamIndex | null }

const cut = (line: string[]): [string, string][] => Array.from({ length: line.length / 2 }, (_, i) => [line[2 * i]!, line[2 * i + 1]!]);
const turned = (line: string[], by: number) => [...line.slice(by % line.length), ...line.slice(0, by % line.length)];

/** One team's pairs: everybody plays at least `times` times, in both parts. */
function teamPairs(team: string[], times: number): [string, string][] {
  // An even team starts one seat further each lap, or the same person would always give the clues
  const laps = team.length % 2 === 0
    ? Array.from({ length: times }, (_, lap) => turned(team, lap)).flat()
    : Array.from({ length: Math.ceil((team.length * times) / 2) * 2 }, (_, i) => team[i % team.length]!);
  return cut(laps);
}

/** Both teams take turns and play equally often. */
export function groupSchedule(teams: [string[], string[]], times: number, first: TeamIndex): Pair[] {
  const pairs = [teamPairs(teams[0], times), teamPairs(teams[1], times)] as const;
  return pairs[0].flatMap((_, i) => ([first, 1 - first] as TeamIndex[]).map((team) => {
    const [giverId, guesserId] = pairs[team][i]!;
    return { giverId, guesserId, team };
  }));
}

/** Pairs drawn among everybody: exactly `times` turns each, parts swapped every second lap. */
export function soloSchedule(ids: string[], times: number): Pair[] {
  const met = new Set<string>();
  const key = ([a, b]: [string, string]) => [a, b].sort().join('|');
  const out: [string, string][] = [];
  let line = ids;
  for (let lap = 0; lap < times; lap++) {
    if (lap % 2) line = turned(line, 1); // whoever gave the clues now sits down, with somebody else
    else for (let tries = 0; tries < 200; tries++) {
      line = shuffle(ids);
      if (!cut(line).some((p) => met.has(key(p)))) break;
    }
    for (const p of cut(line)) { met.add(key(p)); out.push(p); }
  }
  return out.map(([giverId, guesserId]) => ({ giverId, guesserId, team: null }));
}
