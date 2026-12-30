import { mock } from 'node:test';
import type { Player } from '@tv-party-games/shared';

export const players = (n: number): Player[] => Array.from({ length: n }, (_, i) => ({
  id: `p${i}`, name: `Jogador ${i}`, avatarId: 'beer', score: 0, wins: 0, connected: true, isHost: false, joinedAt: i,
}));

/** Freezes Date.now(); returns a way to move it. */
export function clock(): (ms: number) => void {
  mock.timers.reset();
  mock.timers.enable({ apis: ['Date'], now: 1_000_000 });
  return (ms) => mock.timers.tick(ms);
}

/** Same dice for the same seed, so a failing random match can be replayed. */
export function seed(n: number): () => number {
  let a = n >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  mock.method(Math, 'random', next);
  return next;
}
export const one = <T>(list: readonly T[], rnd: () => number): T => list[Math.floor(rnd() * list.length)]!;
