import { useEffect } from 'react';
import { sfx } from '../audio/sound.ts';

const DIRS: Record<string, [number, number]> = {
  ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1],
};

/** TV remotes send arrow keys: move focus to the nearest button in that direction. */
export function useSpatialNav(): void {
  useEffect(() => {
    let idle: ReturnType<typeof setTimeout>;
    const root = document.documentElement;
    const wake = () => {
      root.classList.remove('idle');
      clearTimeout(idle);
      idle = setTimeout(() => root.classList.add('idle'), 4000);
    };

    const onKey = (e: KeyboardEvent) => {
      const dir = DIRS[e.key];
      if (!dir || e.target instanceof HTMLInputElement) return;
      const scopes = document.querySelectorAll('[data-nav-scope]');
      const scope = scopes[scopes.length - 1] ?? document;
      const all = [...scope.querySelectorAll<HTMLElement>('button:not(:disabled)')].filter((el) => el.offsetParent !== null);
      if (!all.length) return;
      e.preventDefault();

      const from = document.activeElement as HTMLElement | null;
      if (!from || !all.includes(from)) {
        (all.find((el) => el.dataset.primary !== undefined) ?? all[0]!).focus();
        sfx.move();
        return;
      }
      const a = from.getBoundingClientRect();
      const center = (r: DOMRect) => [r.x + r.width / 2, r.y + r.height / 2] as const;
      const [ax, ay] = center(a);
      let best: HTMLElement | null = null;
      let bestScore = Infinity;
      for (const el of all) {
        if (el === from) continue;
        const [x, y] = center(el.getBoundingClientRect());
        const along = (x - ax) * dir[0] + (y - ay) * dir[1];
        const across = Math.abs((x - ax) * dir[1]) + Math.abs((y - ay) * dir[0]);
        if (along < 4) continue;
        const score = along + across * 2.5;
        if (score < bestScore) { bestScore = score; best = el; }
      }
      if (best) { best.focus(); sfx.move(); }
    };

    window.addEventListener('keydown', onKey);
    window.addEventListener('mousemove', wake);
    wake();
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('mousemove', wake);
      clearTimeout(idle);
      root.classList.remove('idle');
    };
  }, []);
}
