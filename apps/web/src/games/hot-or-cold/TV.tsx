import { motion } from 'framer-motion';
import type { Player } from '@tv-party-games/shared';
import { useHotOrCold } from './context.tsx';
import { REVEAL } from './reveal.ts';
import { useRoomStore } from '../../stores/room.store.ts';
import { useStage } from '../../hooks/useStage.ts';
import { GameFrame } from '../../tv/components/GameFrame.tsx';
import { DoneBadge } from '../../tv/components/PlayersBar.tsx';
import { TeamBand, TeamsDrawn } from '../../tv/components/Teams.tsx';
import { Avatar } from '../../shared/components/Avatar.tsx';
import { heat, Thermo } from '../../shared/components/Thermo.tsx';
import { Icon, Snack } from '../../shared/pixel/art.tsx';
import { TEAMS } from '../../theme/teams.ts';
import type { Guess, HotOrColdPublicState } from '../../types/hot-or-cold.ts';

export default function HotOrColdTV() {
  const { pub, room } = useHotOrCold();
  const results = useRoomStore((s) => s.phaseResults !== null);
  const players = room?.players ?? [];
  const showing = pub.subPhase === 'reveal';
  return (
    <GameFrame
      ownBoard={!!pub.teams}
      progress={pub.subPhase === 'teams' ? 'Times sorteados' : `Dica ${pub.turn + 1} de ${pub.totalTurns}`}
      timer={showing ? null : { leftMs: pub.timeLeftMs, totalMs: pub.totalTimeMs }}
      lit={(p) => p.id === pub.giverId || pub.doneIds.includes(p.id)}
      badge={(p) => (p.id === pub.giverId ? <span className="text-beer"><Icon name="pencil" size={2} label="Dá a dica" /></span>
        : pub.subPhase === 'guess' && pub.doneIds.includes(p.id) ? <DoneBadge />
        : pub.teams ? <Snack index={TEAMS[pub.teams[0].ids.includes(p.id) ? 0 : 1].snack} size={1.9} /> : null)}
    >
      {pub.subPhase === 'teams' && pub.teams ? <TeamsDrawn teams={pub.teams} players={players} />
        : showing ? <Reveal key={pub.turn} pub={pub} players={players} done={results} /> : <Thinking pub={pub} players={players} />}
    </GameFrame>
  );
}

function Clue({ text, small = false }: { text: string; small?: boolean }) {
  return (
    <motion.div initial={{ scale: 0.7, rotate: -2 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 15 }}
      className={`px px-foam max-w-full px-10 text-center font-display leading-none [--n:0.5rem] ${small ? `py-2.5 ${text.length > 26 ? 'text-4xl' : 'text-5xl'}` : `py-6 ${text.length > 26 ? 'text-6xl' : 'text-[5.4rem]'}`}`} data-testid="clue">
      “{text}”
    </motion.div>
  );
}

function Thinking({ pub, players }: { pub: HotOrColdPublicState; players: Player[] }) {
  const giver = players.find((p) => p.id === pub.giverId);
  const writing = pub.subPhase === 'clue';
  return (
    <div className="flex flex-1 flex-col items-center justify-between pb-[5.5rem]">
      <div className="flex w-full flex-1 flex-col items-center justify-center gap-5">
        {writing ? (
          <>
            {giver && <Avatar avatarId={giver.avatarId} size={11} connected={giver.connected} />}
            <h2 className="w-full truncate text-center font-display text-7xl leading-none">{pub.giverName} dá a dica</h2>
            <p className="text-3xl text-lilac">{giver?.connected === false ? 'Acorde seu celular!' : 'Só essa pessoa sabe onde está o ponto secreto. Nada de números!'}</p>
          </>
        ) : (
          <>
            <p className="text-3xl font-semibold text-lilac">Para {pub.giverName}, onde fica isto?</p>
            <Clue text={pub.clue ?? ''} />
            <p className="text-3xl font-semibold" data-testid="locked-in"><b className="text-lime">{pub.doneIds.length}</b> de {pub.guessers} {pub.doneIds.length === 1 ? 'cravou' : 'cravaram'}</p>
          </>
        )}
      </div>
      <Thermo cold={pub.cold} hot={pub.hot} height={5.5} big>
        <motion.span className="absolute -top-[1.2rem] flex h-[7.9rem] w-[5rem] -translate-x-1/2 items-center justify-center" animate={{ left: ['8%', '92%', '8%'] }} transition={{ duration: 9, ease: 'easeInOut', repeat: Infinity }}>
          <span className="extrude font-display text-[6.4rem] leading-none text-foam" style={{ ['--side' as string]: '#7A4CC0' }}>?</span>
        </motion.span>
      </Thermo>
    </div>
  );
}

const ROWS = 3;
/** Nobody on top of anybody: each guess takes the closest free place above its mark. */
function seat(guesses: Guess[], width: number, cell: number): { guess: Guess; column: number; row: number }[] {
  const columns = Math.floor(width / cell), used = Array<number>(columns).fill(0);
  return guesses.map((guess) => {
    const want = Math.max(0, Math.min(columns - 1, Math.floor((guess.value / 100) * columns)));
    const column = used.map((n, c) => ({ n, c })).filter((x) => x.n < ROWS).sort((a, b) => Math.abs(a.c - want) - Math.abs(b.c - want))[0]?.c ?? want;
    return { guess, column, row: used[column]!++ };
  });
}

function Reveal({ pub, players, done }: { pub: HotOrColdPublicState; players: Player[]; done: boolean }) {
  const stage = useStage(pub.turn, [REVEAL.guesses, REVEAL.point, REVEAL.points], done);
  if (pub.skipped) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
        <h2 className="font-display text-7xl leading-none text-beer">Ficou sem dica</h2>
        <p className="text-3xl text-lilac">{pub.giverName} pensou demais. Ninguém pontua.</p>
      </div>
    );
  }
  // The scoreboard takes its share of the stage at the end
  const width = done && !pub.teams ? 71 : 112, cell = 7;
  const places = seat(pub.guesses ?? [], width, cell), columns = Math.floor(width / cell);
  const target = pub.target ?? 50;
  const near = (g: Guess) => g.points === 300;
  return (
    <div className="flex flex-1 flex-col items-center justify-between">
      <Clue text={pub.clue ?? ''} small />
      <ul className="relative min-h-0 w-full flex-1" aria-label="Palpites">
        {stage >= 1 && places.map(({ guess, column, row }, i) => {
          const p = players.find((x) => x.id === guess.id);
          return (
            <motion.li key={guess.id} layout="position" initial={{ y: '-12rem', opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: done ? 0 : i * Math.min(0.28, 2.4 / places.length), type: 'spring', stiffness: 260, damping: 17 }}
              className="absolute flex flex-col items-center" style={{ width: `${100 / columns}%`, left: `${(column / columns) * 100}%`, bottom: `${row * 6.1 + 0.4}rem` }} data-testid={`guess-${p?.name}`} data-value={guess.value}>
              <Avatar avatarId={p?.avatarId ?? 'ghost'} size={2.9} />
              <span className="w-full truncate px-0.5 text-center text-xl font-semibold leading-tight">{p?.name}</span>
              <span className={`h-[1.4rem] font-display text-2xl leading-none ${near(guess) ? 'text-beer' : guess.points ? 'text-lime' : 'text-lilac'}`}>{stage >= 3 ? (guess.points ? `+${guess.points}` : '0') : ''}</span>
            </motion.li>
          );
        })}
      </ul>
      <Thermo cold={pub.cold} hot={pub.hot} height={4.2} big gap={4.2}>
        {stage >= 1 && (pub.guesses ?? []).map((g) => <span key={g.id} className="absolute -top-1.5 h-[58%] w-[0.7rem] -translate-x-1/2 border-[0.2rem] border-ink bg-foam" style={{ left: `${g.value}%` }} />)}
        {stage >= 2 && (
          <motion.div initial={{ y: '-16rem' }} animate={{ y: 0 }} transition={{ type: 'spring', stiffness: 420, damping: 20 }} className="absolute -bottom-3 -top-6 w-[1.1rem] -translate-x-1/2 border-[0.3rem] border-ink bg-foam" style={{ left: `${target}%` }} data-testid="point" data-value={target}>
            <span className="px absolute left-1/2 top-full whitespace-nowrap px-3 py-1 font-display text-3xl leading-none text-ink [--n:0.3rem]" style={{ ['--bg' as string]: heat(target), transform: `translateX(-${Math.max(12, Math.min(88, target))}%)` }}>Era aqui!</span>
          </motion.div>
        )}
      </Thermo>
      {/* Kept clear of what Caneco says, on the right */}
      <div className="flex h-[5.7rem] w-full shrink-0 items-end">
        {stage >= 3 && (pub.teams ? <div className="w-[79rem]"><TeamBand teams={pub.teams} gains={pub.teamPoints!} /></div>
          : <p className="max-w-[79rem] truncate text-3xl font-semibold">{pub.giverName} ganha a média da mesa: <b className="text-beer">+{pub.giverPoints}</b></p>)}
      </div>
    </div>
  );
}
