import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import type { GamePhaseResultsPayload } from '@tv-party-games/shared';
import { Avatar } from '../../shared/components/Avatar.tsx';

/** Opens in last round's order, then everyone slides to their new place. */
export function Scoreboard({ results }: { results: GamePhaseResultsPayload }) {
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setSettled(true), 1300);
    return () => clearTimeout(id);
  }, []);

  const delta = (id: string) => results.phaseScores[id] ?? 0;
  const scoreOf = (p: { id: string; score: number }) => (settled ? p.score : p.score - delta(p.id));
  const sorted = [...results.players].sort((a, b) => scoreOf(b) - scoreOf(a) || a.joinedAt - b.joinedAt);
  const dense = sorted.length > 8;
  const leads = (p: { id: string; score: number }) => scoreOf(p) > 0 && scoreOf(p) === scoreOf(sorted[0]!);

  return (
    <section className="flex w-[40rem] shrink-0 flex-col" aria-label="Classificação">
      <h2 className="mb-1 ml-2 font-display text-3xl text-beer">Pontos</h2>
      <ol className={`grid content-start ${dense ? 'grid-cols-2 gap-x-1' : 'grid-cols-1 gap-y-1'}`}>
        {sorted.map((p) => (
          <motion.li
            layout
            key={p.id}
            data-testid={`rank-${p.name}`}
            transition={{ type: 'spring', stiffness: 260, damping: 26 }}
            className={`px flex items-center ${dense ? 'h-12 gap-1.5 px-2 [--n:0.125rem]' : 'h-14 gap-3 px-3 [--n:0.1875rem]'} ${leads(p) ? 'px-beer' : ''}`}
          >
            <span className={`font-display ${dense ? 'w-6 text-2xl' : 'w-8 text-3xl'}`}>{sorted.findIndex((x) => scoreOf(x) === scoreOf(p)) + 1}</span>
            <Avatar avatarId={p.avatarId} size={dense ? 2.25 : 3} />
            <span className={`min-w-0 flex-1 truncate font-semibold ${dense ? 'text-xl' : 'text-2xl'}`}>{p.name}</span>
            {delta(p.id) !== 0 && !(dense && settled) && (
              <motion.span
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ delay: 0.35 }}
                className={`font-display ${dense ? 'text-xl' : 'text-2xl'} ${leads(p) ? 'text-ink/70' : 'text-lima'}`}
              >
                +{delta(p.id)}
              </motion.span>
            )}
            <span data-testid="total" className={`text-right font-display tabular-nums ${dense ? 'w-14 text-2xl' : 'w-24 text-3xl'}`}>{scoreOf(p)}</span>
          </motion.li>
        ))}
      </ol>
    </section>
  );
}
