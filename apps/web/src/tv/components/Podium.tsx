import { motion } from 'framer-motion';
import type { Player } from '@tv-party-games/shared';
import { Avatar } from '../../shared/components/Avatar.tsx';
import { Icon } from '../../shared/pixel/art.tsx';

const STEP = [
  { h: 17, bg: '#FFB51F', side: '#E8820C', order: 2, delay: 1.1 },
  { h: 12, bg: '#F0DDB8', side: '#C9B08A', order: 1, delay: 0.6 },
  { h: 8, bg: '#D98A4E', side: '#A8622C', order: 3, delay: 0.2 },
];

/** The three best on their steps, everybody else in a list. */
export function Podium({ players, counter, narrow = false }: { players: Player[]; counter: number; narrow?: boolean }) {
  // Equal scores share the step
  const place = (p: Player) => players.filter((o) => o.score > p.score).length;
  const champs = players.filter((p) => place(p) === 0);
  const top = players.slice(0, 3);
  const rest = players.slice(3);
  return (
    <>
      <h1 className={`absolute left-10 top-6 truncate font-display text-6xl text-beer ${narrow ? 'max-w-[46rem]' : 'max-w-[62rem]'}`}>
        {champs.length === 1 ? `${champs[0]!.name} ganhou!` : 'Empate no topo!'}
      </h1>
      <div className="absolute left-10 flex items-end gap-2" style={{ bottom: `${counter - 0.7}rem` }}>
        {top.map((p, i) => {
          const s = STEP[Math.min(2, place(p))]!;
          return (
            <motion.div key={p.id} className="flex w-[17rem] flex-col items-center" style={{ order: STEP[i]!.order }}
              initial={{ y: '40rem' }} animate={{ y: 0 }} transition={{ delay: STEP[i]!.delay, type: 'spring', stiffness: 170, damping: 18 }}>
              {place(p) === 0 && <motion.div initial={{ y: '-20rem' }} animate={{ y: 0 }} transition={{ delay: 1.7, type: 'spring', bounce: 0.5 }} className="mb-1 text-beer"><Icon name="crown" size={4.5} /></motion.div>}
              <Avatar avatarId={p.avatarId} size={place(p) === 0 ? 12 : 9} />
              <div className="w-full pt-4 text-center text-ink shadow-[0_0_0_0.375rem_#1C0C33]"
                style={{ height: `${s.h}rem`, background: `linear-gradient(${s.bg} 1.2rem, ${s.side} 1.2rem 1.6rem, ${s.bg} 1.6rem)` }}>
                <div className="mt-3 truncate px-2 text-3xl font-bold">{p.name}</div>
                <div className="font-display text-5xl leading-tight">{p.score}</div>
              </div>
            </motion.div>
          );
        })}
      </div>
      {rest.length > 0 && (
        <ol className={`absolute left-[66rem] top-[9rem] grid gap-x-8 ${rest.length > 9 ? 'grid-cols-2' : ''}`} start={4}>
          {rest.map((p) => (
            <li key={p.id} className="flex h-[3.6rem] w-[23rem] items-center gap-3 text-2xl">
              <span className="w-9 text-right font-display text-3xl text-lilac">{place(p) + 1}</span>
              <Avatar avatarId={p.avatarId} size={3} />
              <span className="min-w-0 flex-1 truncate font-semibold">{p.name}</span>
              <span className="font-display text-3xl text-beer">{p.score}</span>
            </li>
          ))}
        </ol>
      )}
    </>
  );
}
