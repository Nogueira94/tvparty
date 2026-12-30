import type { PublicKeg } from '@tv-party-games/shared';
import { useRemaining } from '../../hooks/useRemaining.ts';

/** What is left on a fuse, which may burn faster than the clock or be stopped. */
export function useFuse(keg: Pick<PublicKeg, 'leftMs' | 'speed' | 'waiting' | 'state'>, live: boolean): number {
  const left = useRemaining(keg.leftMs / keg.speed) * keg.speed;
  return live && keg.state === 'lit' && !keg.waiting ? left : keg.leftMs;
}

export function clockText(ms: number): string {
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
