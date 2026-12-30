import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import type { Player } from '@tv-party-games/shared';
import { useLastCall } from './context.tsx';
import { Lives } from './Lives.tsx';
import { GameFrame } from '../../tv/components/GameFrame.tsx';
import { DoneBadge } from '../../tv/components/PlayersBar.tsx';
import { TeamsDrawn } from '../../tv/components/Teams.tsx';
import { Avatar } from '../../shared/components/Avatar.tsx';
import { Icon, Snack } from '../../shared/pixel/art.tsx';
import { Prop } from '../../shared/pixel/last-call.tsx';
import type { PropName } from '../../shared/pixel/last-call.tsx';
import { MascotSimple } from '../../shared/mascot/Mascot.tsx';
import { TEAMS } from '../../theme/teams.ts';
import { ORDERS } from '../../types/last-call.ts';
import type { Kind, LastCallPublicState } from '../../types/last-call.ts';

interface Part { pub: LastCallPublicState; players: Player[] }
const PICTURE: Record<Kind, PropName> = { fill: 'half', fly: 'fly', bottle: 'bottle', bill: 'bill', odd_one: 'mirrored', boss_says: 'waiter', hands_off: 'openHand', sequence: 'coaster', toast: 'glass', wipe: 'sponge' };

export default function LastCallTV() {
  const { pub, room } = useLastCall();
  const players = room?.players ?? [];
  const lives = (p: Player) => pub.lives?.[p.id] ?? 1;
  const running = pub.subPhase === 'live';
  return (
    <GameFrame
      ownBoard={!!pub.teams}
      progress={pub.subPhase === 'teams' ? 'Times sorteados' : `Rodada ${pub.round} de ${pub.totalRounds}, desafio ${pub.no}`}
      timer={running ? { leftMs: pub.timeLeftMs, totalMs: pub.totalTimeMs } : null}
      dim={(p) => pub.mode === 'individual' && lives(p) === 0}
      lit={(p) => pub.champions.includes(p.id) || (pub.verdict?.best?.id === p.id && pub.subPhase === 'verdict')}
      badge={(p) => (running && pub.doneIds.includes(p.id) ? <DoneBadge />
        : pub.teams ? <Snack index={TEAMS[pub.teams[0].ids.includes(p.id) ? 0 : 1].snack} size={1.9} />
        : lives(p) > 0 ? <Lives left={lives(p)} max={pub.maxLives} size={1.4} /> : <Prop name="paperBall" size={2} label="Chato do Bar" />)}
    >
      {pub.subPhase === 'teams' && pub.teams ? <TeamsDrawn teams={pub.teams} players={players} /> : (
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="flex min-h-0 flex-1 flex-col items-center justify-center">
            {(pub.subPhase === 'order' || running) && <Order key={pub.no} pub={pub} players={players} />}
            {pub.subPhase === 'verdict' && <Verdict key={pub.no} pub={pub} players={players} />}
            {pub.subPhase === 'end' && <Champion pub={pub} players={players} />}
          </div>
          {pub.teams && <Kegs pub={pub} />}
        </div>
      )}
    </GameFrame>
  );
}

function Order({ pub, players }: Part) {
  const kind = pub.kind!, c = pub.challenge, { shout, how } = ORDERS[kind];
  const said = c?.kind === 'boss_says' ? c.who : null;
  const name = (id: string) => players.find((p) => p.id === id)?.name;
  return (
    <div className="flex w-full flex-col items-center gap-6">
      <div className="flex w-full items-center justify-center gap-12">
        <motion.div initial={{ scale: 0, rotate: -20 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 14 }} className="flex shrink-0 items-end">
          {said === 'caneco' ? <MascotSimple anim="pointing_talking" size={24} /> : kind === 'boss_says' && !said ? <span className="font-display text-[20rem] leading-[0.8] text-lilac">?</span>
            : <Prop name={PICTURE[kind]} size={pub.teams ? 17 : 21} />}
          {kind === 'toast' && <span className="-ml-6"><Prop name="mirrored" size={pub.teams ? 17 : 21} /></span>}
        </motion.div>
        <div className="max-w-[66rem]">
          <motion.h2 initial={{ scale: 1.7 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 420, damping: 16 }} className={`extrude font-display leading-[1.02] text-beer ${shout.length > 14 ? 'text-[8.4rem]' : 'text-[10.5rem]'}`} data-testid="shout">
            {said ? (said === 'caneco' ? 'Aperta logo!' : 'Aperta logo, vai!') : shout}
          </motion.h2>
          <p className="mt-5 text-[2.6rem] font-semibold leading-tight">{how}</p>
        </div>
      </div>
      {pub.thrown.length > 0 && (
        <motion.p initial={{ y: '2rem', opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="flex items-center gap-3 text-3xl font-semibold text-lilac">
          <Prop name="paperBall" size={3} />{pub.thrown.length === 1 ? `${name(pub.thrown[0]!.from)} jogou um guardanapo em ${name(pub.thrown[0]!.to)}!` : `${pub.thrown.length} guardanapos voando!`}
        </motion.p>
      )}
    </div>
  );
}

const time = (ms: number) => `${(ms / 1000).toFixed(2).replace('.', ',')} s`;

function Verdict({ pub, players }: Part) {
  const v = pub.verdict!;
  const find = (id: string) => players.find((p) => p.id === id);
  const n = v.losers.length, size = n > 12 ? 4.6 : n > 7 ? 6 : 8;
  const best = v.best && find(v.best.id);
  const aimed = pub.kind === 'fill' || pub.kind === 'toast';
  return (
    <div className="flex w-full items-center justify-center gap-10">
      <div className="flex min-w-0 max-w-[78rem] flex-col items-center gap-5 text-center">
        {n === 0 && <Prop name={v.forgiven ? 'noFoam' : 'glass'} size={15} />}
        <h2 className={`font-display text-7xl leading-none ${n ? 'text-ember' : 'text-lime'}`} data-testid="verdict">
          {v.forgiven ? 'Todo mundo errou. A casa perdoa!' : n === 0 ? 'Ninguém derramou!' : n === 1 ? 'Perdeu um chope' : `${n} perderam um chope`}
        </h2>
        {n > 0 && (
          <ul className="flex flex-wrap justify-center gap-x-3 gap-y-2" aria-label="Quem perdeu">
            {v.losers.map((id, i) => {
              const p = find(id), out = v.out.includes(id);
              return (
                <motion.li key={id} initial={{ y: '-8rem', opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: i * 0.05, type: 'spring', stiffness: 300, damping: 16 }} className="flex flex-col items-center" style={{ width: `${size + 4}rem` }}>
                  <Avatar avatarId={p?.avatarId ?? 'ghost'} size={size} className={out ? 'grayscale' : ''} />
                  <span className="w-full truncate text-2xl font-semibold">{p?.name}</span>
                  <span className={`font-display text-3xl leading-none ${out ? 'text-lilac' : 'text-ember'}`}>{out ? 'Secou!' : <span className="inline-flex items-center gap-1">−1<Icon name="mug" size={1.5} /></span>}</span>
                </motion.li>
              );
            })}
          </ul>
        )}
        {v.back.length > 0 && (
          <p className="px px-lime flex items-center gap-3 px-5 py-2 text-3xl font-bold"><Prop name="paperBall" size={2.6} />{v.back.length === 1 ? `${find(v.back[0]!)?.name} voltou ao balcão!` : `${v.back.length} pessoas voltaram ao balcão!`}</p>
        )}
      </div>
      {best && v.best && (
        <section aria-label="O melhor" className="px px-beer flex w-[21rem] shrink-0 flex-col items-center gap-1 px-4 py-5 text-center [--n:0.375rem]">
          <Icon name="crown" size={3} /><Avatar avatarId={best.avatarId} size={8} />
          <span className="w-full truncate text-3xl font-bold">{best.name}</span>
          <span className="font-display text-4xl leading-none">{aimed ? 'Que pontaria!' : time(v.best.ms)}</span>
        </section>
      )}
    </div>
  );
}

function Champion({ pub, players }: Part) {
  const champs = players.filter((p) => pub.champions.includes(p.id));
  let who: ReactNode, title: string;
  if (pub.teams) {
    title = pub.wonBy === null ? 'Rodada empatada!' : `A rodada é do ${TEAMS[pub.wonBy].name}!`;
    who = pub.wonBy === null ? <Icon name="cup" size={13} className="text-beer" /> : <Snack index={TEAMS[pub.wonBy].snack} size={15} />;
  } else {
    title = champs.length === 1 ? `A saideira é de ${champs[0]!.name}!` : 'Empate no balcão!';
    who = <div className="flex gap-4">{champs.slice(0, 5).map((p) => <Avatar key={p.id} avatarId={p.avatarId} size={champs.length > 1 ? 9 : 15} />)}</div>;
  }
  return (
    <div className="flex max-w-full flex-col items-center gap-5 text-center">
      <motion.div initial={{ y: '-20rem' }} animate={{ y: 0 }} transition={{ type: 'spring', stiffness: 170, damping: 13 }} className="flex flex-col items-center">{!pub.teams && <Icon name="crown" size={5} className="text-beer" />}{who}</motion.div>
      <h2 className={`font-display leading-tight text-beer ${title.length > 26 ? 'text-6xl' : 'text-7xl'}`}>{title}</h2>
    </div>
  );
}

/** What is left in each team's barrel. */
function Kegs({ pub }: { pub: LastCallPublicState }) {
  return (
    <div className="flex shrink-0 gap-4 pr-[13rem]">
      {([0, 1] as const).map((t) => {
        const left = pub.pools![t], max = pub.poolMax![t];
        return (
          <section key={t} aria-label={TEAMS[t].name} className="px px-night relative flex h-[5rem] flex-1 items-center gap-3 px-4 [--n:0.375rem]">
            <motion.div className="absolute inset-y-0 left-0" style={{ background: TEAMS[t].color }} initial={false} animate={{ width: `${(left / Math.max(1, max)) * 100}%` }} transition={{ duration: 0.5 }} />
            <span className="px relative flex items-center gap-3 px-3 py-1 [--n:0.25rem]"><Snack index={TEAMS[t].snack} size={2.4} /><span className="font-display text-3xl leading-none">{TEAMS[t].short}</span></span>
            <span className="flex-1" />
            <span className="px relative px-3 py-1 font-display text-4xl leading-none [--n:0.25rem]" data-testid={`beers-${t}`}>{left}</span>
          </section>
        );
      })}
    </div>
  );
}
