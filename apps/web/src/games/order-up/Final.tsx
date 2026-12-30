import { motion } from 'framer-motion';
import type { GameOverPayload } from '@tv-party-games/shared';
import { PlayersBar } from '../../tv/components/PlayersBar.tsx';
import { TeamsFinal } from '../../tv/components/Teams.tsx';
import { teamEnding } from '../../theme/teams.ts';
import type { OrderUpPublicState } from '../../types/order-up.ts';
import { barsAsTeams } from './TV.tsx';

export function OrderUpFinal({ over, counter }: { over: GameOverPayload; counter: number }) {
  const pub = over.publicState as OrderUpPublicState;
  if (pub.mode === 'rivals') return <TeamsFinal teams={barsAsTeams(pub.bars)} players={over.players} counter={counter} />;
  const bar = pub.bars[0]!, before = over.record?.previous ?? 0, best = bar.score > before;
  return (
    <>
      <div className="absolute left-10 top-[9rem] flex w-[80rem] flex-col items-center gap-6 text-center">
        <h1 className="extrude font-display text-[7.5rem] leading-none text-beer" style={{ ['--side' as string]: '#A8441C' }}>{pub.closed ? 'O bar fechou!' : 'Fim do expediente!'}</h1>
        <dl className="px px-foam flex divide-x-[0.25rem] divide-ink/20 py-5 [--n:0.375rem]">
          {([['Pontos', bar.score], ['Clientes', bar.served], ['Turno', pub.shift]] as const).map(([label, n], i) => (
            <motion.div key={label} initial={{ opacity: 0, y: '2rem' }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 + i * 0.3 }} className="flex w-[19rem] flex-col-reverse items-center">
              <dt className="text-3xl font-semibold text-ink/75">{label}</dt><dd className="font-display text-[7rem] leading-none">{n}</dd>
            </motion.div>
          ))}
        </dl>
        <p className={`text-4xl font-semibold ${best && before ? 'text-lime' : ''}`} data-testid="record">
          {bar.score === 0 ? 'Ninguém foi servido. Mais uma?' : !before ? 'É o primeiro recorde da noite. Quem supera?' : best ? `Novo recorde da noite! Antes era ${before}` : `O recorde da noite continua ${before}`}
        </p>
      </div>
      <PlayersBar players={over.players} counter={counter} max={7} lit={() => bar.score > 0} />
    </>
  );
}

export function orderUpPhoneFinal(over: GameOverPayload, playerId: string): { title: string; detail: string } | undefined {
  const pub = over.publicState as OrderUpPublicState;
  if (pub.mode === 'rivals') return teamEnding(barsAsTeams(pub.bars), playerId);
  const bar = pub.bars[0]!, before = over.record?.previous ?? 0;
  return {
    title: before && bar.score > before ? 'Novo recorde!' : pub.closed ? 'O bar fechou!' : 'Fim do expediente!',
    detail: `${bar.served} cliente${bar.served === 1 ? '' : 's'} até o turno ${pub.shift}`,
  };
}
