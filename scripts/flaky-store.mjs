/**
 * A content store that misbehaves on purpose, for `pnpm check`: it is down at first, brings other questions in
 * the middle of the matches, sometimes never answers, and refuses one match in three. Nobody should notice.
 * What it accepts is written to FLAKY_LOG, one match per line.
 */
import { appendFile } from 'node:fs/promises';

export const contract = 1;
const never = () => new Promise(() => {});
let loads = 0, asks = 0, saves = 0;

export async function load() {
  if (!loads++) throw new Error('down, on purpose');
  return {
    'quiz-battle': Array.from({ length: 60 }, (_, i) => ({ id: `flaky-${i}`, text: `Quanto é ${i} mais 1?`, options: [i + 1, i + 2, i + 3, i + 4].map(String), correctIndex: 0, category: 'Contas', difficulty: 'easy' })),
    profile: 'not a list', 'three-clues': [null, 7, ''], 'no-such-game': [1],
  };
}

export const seen = () => [() => Promise.reject(new Error('refused, on purpose')), never, async () => ({ 'quiz-battle': ['flaky-1', 'gone'], profile: 5 }), async () => null][asks++ % 4]();

export async function record(match) {
  if (saves++ % 3 === 0) throw new Error('refused, on purpose');
  await appendFile(process.env.FLAKY_LOG, `${JSON.stringify(match)}\n`);
}
