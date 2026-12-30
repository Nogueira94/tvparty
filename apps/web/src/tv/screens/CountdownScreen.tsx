import { motion } from 'framer-motion';
import { useRoomStore } from '../../stores/room.store.ts';
import { GameLogo } from '../../shared/pixel/art.tsx';
import { themeFor } from '../../theme/games.ts';

/** A glass fills up while everybody gets ready. */
export default function CountdownScreen() {
  const count = useRoomStore((s) => s.countdown) ?? 3;
  const room = useRoomStore((s) => s.room);
  const id = room?.currentGameId;
  const fill = (3 - count) / 3;

  return (
    <div className="absolute inset-0 flex flex-col items-center">
      <div className="mt-[4.5rem] flex items-center gap-6">
        {id && <GameLogo gameId={id} size={6} />}
        <h1 className="font-display text-7xl" style={{ color: themeFor(id).color }}>{room?.currentGameName}</h1>
      </div>

      {/* The mug stands on the counter */}
      <div className="absolute bottom-[8.4rem] flex items-end">
        <div className="relative h-[34rem] w-[27rem]">
          <div className="absolute inset-0 border-[1rem] border-t-0 border-foam bg-ink/60 shadow-[0_0_0_0.5rem_#1C0C33]">
            <motion.div className="absolute inset-x-0 bottom-0 bg-beer" initial={false} animate={{ height: `${fill * 92}%` }} transition={{ duration: 0.8, ease: 'easeOut' }}>
              <div className="absolute inset-y-0 left-0 w-10 bg-amber" />
              <div className="absolute inset-y-0 left-[45%] w-6 bg-amber/60" />
              <div className="absolute inset-y-0 right-5 w-5 bg-white/40" />
              <div className="absolute inset-x-0 bottom-full h-10 bg-foam" />
              {fill === 1 && <motion.div initial={{ y: '3rem' }} animate={{ y: 0 }} className="absolute -inset-x-6 bottom-full mb-6 h-14 bg-foam shadow-[1.5rem_-1.5rem_0_-0.2rem_#FFF4DC,-2rem_-1rem_0_-0.4rem_#FFF4DC]" />}
            </motion.div>
          </div>
          <div className="absolute inset-0 flex items-center justify-center" aria-live="assertive">
            <motion.div key={count} initial={{ scale: 1.6 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 380, damping: 17 }}
              className="extrude font-display text-[16rem] leading-none text-foam" style={{ ['--side' as string]: '#D93A72' }}>
              {count > 0 ? count : 'Vai!'}
            </motion.div>
          </div>
        </div>
        <div className="mb-[8rem] h-[17rem] w-[9rem] border-[2rem] border-l-0 border-foam shadow-[0.5rem_0_0_0_#1C0C33,0_0.5rem_0_0_#1C0C33,0_-0.5rem_0_0_#1C0C33]" />
      </div>
    </div>
  );
}
