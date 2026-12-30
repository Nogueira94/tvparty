import type { GameInfo } from '@tv-party-games/shared';
import { motion } from 'framer-motion';
import { GameLogo, Icon } from '../../shared/pixel/art.tsx';
import { GAME_ORDER, themeFor } from '../../theme/games.ts';
import { sfx } from '../../audio/sound.ts';
import { cue } from '../caneco.ts';

export function playersLabel(g: Pick<GameInfo, 'minPlayers' | 'maxPlayers'>): string {
  return `${g.minPlayers} a ${g.maxPlayers}`;
}

/** The bar's menu: two shelves of five. */
export function GamePicker({ games, onPick, busy = false, current }: {
  games: GameInfo[]; onPick: (id: string) => void; busy?: boolean; current?: string | null;
}) {
  const sorted = [...games].sort((a, b) => GAME_ORDER.indexOf(a.id) - GAME_ORDER.indexOf(b.id));
  const first = current ?? sorted[0]?.id;
  return (
    <div className="grid grid-cols-5 gap-x-3.5 gap-y-3">
      {sorted.map((g, i) => {
        const t = themeFor(g.id);
        return (
          <motion.div key={g.id} initial={{ y: '3rem', opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: i * 0.05, duration: 0.25 }} className="flex min-w-0">
            <button
              type="button"
              disabled={busy}
              {...(g.id === first ? { 'data-primary': '', autoFocus: true } : {})}
              onFocus={() => cue(t.pitchAnim, t.pitch, 6000)}
              onMouseEnter={(e) => { if (document.activeElement !== e.currentTarget) e.currentTarget.focus(); }}
              onClick={() => { sfx.tap(); onPick(g.id); }}
              className="px px-foam press group flex h-[16.25rem] min-w-0 flex-1 flex-col text-left [--n:0.375rem]"
            >
              <span className="relative flex h-[7.6rem] w-full shrink-0 items-center gap-2.5 overflow-hidden pl-2.5 pr-1.5" style={{ background: t.color }}>
                <span className="absolute inset-x-0 bottom-0 h-3 bg-ink/20" />
                <span className="relative flex w-[5.9rem] shrink-0 justify-center group-focus:[animation:hop_0.6s_steps(4)_infinite]"><GameLogo gameId={g.id} size={5.7} /></span>
                <span className="relative min-w-0 font-display text-[2.45rem] leading-[0.94]">{g.name}</span>
              </span>
              <span className="flex min-h-0 w-full flex-1 flex-col justify-between px-4 pb-3 pt-2.5">
                <span className="text-[1.6rem] leading-[1.18] text-ink/85">{t.tagline}</span>
                <span className="flex items-center justify-between gap-2 whitespace-nowrap text-2xl font-semibold">
                  <span className="flex items-center gap-2"><Icon name="people" size={1.6} label="Jogadores" />{playersLabel(g)}</span>
                  <span className="flex items-center gap-2"><Icon name="clock" size={1.6} label="Duração" />{g.estimatedMinutes} min</span>
                </span>
              </span>
            </button>
          </motion.div>
        );
      })}
    </div>
  );
}
