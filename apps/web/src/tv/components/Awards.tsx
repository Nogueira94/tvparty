import { motion } from 'framer-motion';
import type { Award, Player } from '@tv-party-games/shared';
import { Avatar } from '../../shared/components/Avatar.tsx';
import { Icon } from '../../shared/pixel/art.tsx';

const COLORS = ['#FFE36B', '#4FD8E6', '#FF8FB4'];

/** The little trophies of the night: a row above the podium, or a column beside whoever won together. */
export function Awards({ awards, players, column = false }: { awards: Award[]; players: Player[]; column?: boolean }) {
  return (
    <ul aria-label="Troféus" className={`absolute flex ${column ? 'left-[91rem] top-[9.5rem] w-[27rem] flex-col gap-1.5' : 'left-8 top-[11.5rem] w-[60rem] gap-2'}`}>
      {awards.map((a, i) => {
        const who = a.ids.map((id) => players.find((p) => p.id === id)).filter((p): p is Player => !!p);
        return (
          <motion.li key={a.title} initial={{ scale: 0, rotate: -6 }} animate={{ scale: 1, rotate: 0 }} transition={{ delay: 2.1 + i * 0.35, type: 'spring', stiffness: 260, damping: 16 }}
            className={`px flex min-w-0 flex-col justify-center gap-1 px-3 text-ink [--n:0.25rem] ${column ? 'h-[8.7rem]' : 'h-[9.6rem] flex-1'}`} style={{ ['--bg' as string]: COLORS[i % COLORS.length] }}>
            <span className="flex items-center gap-2 whitespace-nowrap font-display text-[1.9rem] leading-none"><Icon name="cup" size={1.5} />{a.title}</span>
            <span className="flex min-w-0 items-center gap-2">
              <span className="flex shrink-0 -space-x-5">{who.slice(0, 2).map((p) => <Avatar key={p.id} avatarId={p.avatarId} size={column ? 4.4 : 4} />)}</span>
              <span className="min-w-0 flex-1 leading-tight">
                <span className="block truncate text-2xl font-bold">{who.length > 2 ? `${who[0]!.name} e mais ${who.length - 1}` : who.map((p) => p.name).join(' e ')}</span>
                <span className="line-clamp-2 text-xl leading-[1.15] text-ink/80">{a.detail}</span>
              </span>
            </span>
          </motion.li>
        );
      })}
    </ul>
  );
}
