import type { ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { Player } from '@tv-party-games/shared';
import { Avatar } from '../../shared/components/Avatar.tsx';
import { Icon } from '../../shared/pixel/art.tsx';

interface Props {
  players: Player[];
  counter: number;         // height of the counter they stand at
  max?: number;            // biggest avatar, in rem
  seats?: number;          // show empty coasters up to this many
  badge?: (p: Player) => ReactNode;
  lit?: (p: Player) => boolean; // stands out: answered, being questioned…
  dim?: (p: Player) => boolean; // out of the game
  showWins?: boolean;
}

/** Everybody at the counter. Shrinks to fit, up to 20 people. */
export function PlayersBar({ players, counter, max = 7.5, seats = 0, badge, lit, dim, showWins }: Props) {
  const slots = Math.max(players.length, seats);
  const cell = Math.min(max * 1.35, 98 / Math.max(1, slots));
  const size = Math.min(max, cell * 0.86);
  const text = cell < 8 ? 'text-xl' : 'text-2xl';
  // A full counter leaves no room side by side: names take turns on two rows, twice as wide
  const twoRows = cell < 7;
  const place = (i: number) => `calc(50% + ${(i - slots / 2) * cell}rem)`;

  return (
    <div className="absolute left-4 right-[16rem] flex justify-center" style={{ bottom: 0, height: `${counter + size + 3}rem` }}>
      {Array.from({ length: slots - players.length }, (_, k) => (
        <div key={k} className="absolute flex justify-center" style={{ width: `${cell}rem`, left: place(players.length + k), bottom: `${counter - 0.7}rem` }}>
          <span className="block h-1.5 w-1/2 bg-ink/35" />
        </div>
      ))}
      <AnimatePresence initial={false}>
        {players.map((p, i) => {
          const on = lit?.(p) ?? false;
          return (
            <motion.div
              key={p.id}
              className="absolute flex flex-col items-center transition-[left] duration-300"
              initial={{ y: '3rem', opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: '4rem', opacity: 0 }}
              transition={{ type: 'spring', stiffness: 340, damping: 20 }}
              style={{ width: `${cell}rem`, left: place(i), bottom: `${counter - 0.6}rem` }}
            >
              <div className="absolute flex justify-center" style={{ bottom: `${size + 0.4}rem` }}>{badge?.(p)}</div>
              <div className={dim?.(p) ? 'opacity-40 grayscale' : ''} style={on ? { animation: 'hop 0.5s steps(3) 2' } : undefined}>
                <Avatar avatarId={p.avatarId} size={size} connected={p.connected} />
              </div>
              <div className={`absolute top-full text-center leading-tight ${text}`}
                style={{ width: `${twoRows ? cell * 1.9 : cell}rem`, marginTop: `${twoRows && i % 2 ? 3 : 1.25}rem` }}>
                <div className={`truncate px-1 font-semibold ${twoRows && !p.connected ? 'text-ember' : on ? 'text-beer' : 'text-foam'}`}>{p.name}</div>
                {!p.connected && !twoRows
                  ? <div className="truncate text-ember">sem sinal</div>
                  : showWins && !twoRows && p.wins > 0 && (
                    <div className="flex items-center justify-center gap-1 text-beer"><Icon name="cup" size={1.25} />{p.wins}</div>
                  )}
              </div>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}

export function DoneBadge() {
  return (
    <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} className="px px-lime flex p-1 [--n:0.125rem]">
      <Icon name="check" size={1.25} label="Já respondeu" />
    </motion.span>
  );
}
