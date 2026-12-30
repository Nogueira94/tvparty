import { motion } from 'framer-motion';
import type { Player } from '@tv-party-games/shared';
import { useTresPistas } from './context.tsx';
import { GameFrame } from '../../tv/components/GameFrame.tsx';
import { TeamsDrawn } from '../../tv/components/Teams.tsx';
import { Avatar } from '../../shared/components/Avatar.tsx';
import { Chair, Icon, Snack } from '../../shared/pixel/art.tsx';
import { useRemaining } from '../../hooks/useRemaining.ts';
import { FADE_MS, TEAMS, worth } from '../../types/tres-pistas.ts';
import type { PlayedWord, TeamIndex, TresPistasPublicState } from '../../types/tres-pistas.ts';

export default function TresPistasTV() {
  const { pub, room } = useTresPistas();
  const players = room?.players ?? [];
  const over = pub.subPhase === 'fim_vez';

  return (
    <GameFrame
      ownBoard
      progress={pub.subPhase === 'times' ? (pub.teams ? 'Times sorteados' : 'Duplas sorteadas') : `Rodada ${pub.turn + 1} de ${pub.totalTurns}`}
      timer={over ? null : { leftMs: pub.timeLeftMs, totalMs: pub.totalTimeMs }}
      lit={(p) => p.id === pub.giverId || p.id === pub.guesserId}
      badge={(p) => (
        p.id === pub.giverId && !over ? <span className="text-beer"><Icon name="crown" size={2} label="Mestre da vez" /></span>
          : p.id === pub.guesserId && !over ? <Chair size={2.1} />
          : pub.teams ? <Snack index={TEAMS[pub.teams[0].ids.includes(p.id) ? 0 : 1].snack} size={1.9} /> : null
      )}
    >
      {pub.subPhase === 'times' ? (pub.teams ? <TeamsDrawn teams={pub.teams} players={players} /> : <Pairs pub={pub} players={players} />) : (
        <div className="flex min-h-0 flex-1 gap-7">
          <div className="flex min-w-0 flex-1 flex-col gap-4">
            {pub.subPhase === 'preparar' && <Places pub={pub} players={players} />}
            {pub.subPhase === 'valendo' && <Playing pub={pub} />}
            {over && <Summary pub={pub} />}
          </div>
          <aside className="mb-[5.5rem] flex w-[24rem] shrink-0 flex-col gap-2" aria-label={pub.teams ? 'Placar dos times' : 'Ranking'}>
            {pub.teams ? pub.teams.map((team, i) => <TeamScore key={i} t={i as TeamIndex} total={team.score} pub={pub} />) : <Ranking pub={pub} players={players} />}
          </aside>
        </div>
      )}
    </GameFrame>
  );
}

/** Everybody for themselves: who sits with whom the first time round. */
function Pairs({ pub, players }: { pub: TresPistasPublicState; players: Player[] }) {
  const first = (pub.pairs ?? []).slice(0, Object.keys(pub.scores ?? {}).length / 2);
  const face = (id: string) => players.find((p) => p.id === id);
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-5">
      <h2 className="font-display text-6xl leading-none">Primeiras duplas</h2>
      <ol className={`grid gap-2 ${first.length > 5 ? 'grid-cols-2' : ''}`}>
        {first.map(([a, b], i) => (
          <motion.li key={a} initial={{ x: i % 2 ? '20rem' : '-20rem', opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: i * 0.07, type: 'spring', stiffness: 200, damping: 22 }}
            className="px flex h-[5.4rem] w-[50rem] items-center gap-4 px-5 text-3xl font-bold">
            <span className="w-9 font-display text-4xl text-beer">{i + 1}</span>
            {[a, b].map((id, k) => (
              <span key={id} className="flex min-w-0 flex-1 items-center gap-3">
                <Avatar avatarId={face(id)?.avatarId ?? 'ghost'} size={4} /><span className="min-w-0 flex-1 truncate">{face(id)?.name}</span>
                {k === 0 ? <span className="text-beer"><Icon name="crown" size={1.9} label="Dá as pistas" /></span> : <Chair size={2} />}
              </span>
            ))}
          </motion.li>
        ))}
      </ol>
      <p className="mb-6 text-3xl font-semibold text-lilac">Quem dá as pistas e quem acerta ganham os mesmos pontos.</p>
    </div>
  );
}

function Places({ pub, players }: { pub: TresPistasPublicState; players: Player[] }) {
  const sec = pub.turnMs / 1000;
  const giver = players.find((p) => p.id === pub.giverId);
  const guesser = players.find((p) => p.id === pub.guesserId);
  return (
    <>
      <div className="flex flex-1 items-stretch gap-3">
        <div className="px flex flex-1 flex-col items-center justify-center gap-2 text-center">
          <div className="relative flex h-[13rem] items-end">{giver && <Avatar avatarId={giver.avatarId} size={11} connected={giver.connected} />}</div>
          <h2 className="w-full truncate px-4 font-display text-6xl leading-none">{pub.giverName}</h2>
          <p className="text-3xl font-semibold text-beer">Dá as pistas em voz alta</p>
          <p className="text-2xl text-lilac">{giver?.connected !== false ? 'Toque em Começar no celular' : 'Acorde seu celular!'}</p>
        </div>
        <motion.div key={pub.guesserId} initial={{ scale: 0.9 }} animate={{ scale: 1 }} className="px flex flex-1 flex-col items-center justify-center gap-2 text-center">
          <div className="relative flex h-[13rem] items-end justify-center">
            {guesser && <span className="absolute bottom-[5.2rem]"><Avatar avatarId={guesser.avatarId} size={8} /></span>}
            <span className="relative"><Chair size={9.5} /></span>
          </div>
          <h2 className="w-full truncate px-4 font-display text-6xl leading-none">{pub.guesserName}</h2>
          <p className="text-3xl font-semibold text-beer">Senta de costas para a TV</p>
          <p className="text-2xl text-lilac">Sem espiar o celular dos outros</p>
        </motion.div>
      </div>
      <p className="mb-2 text-center text-3xl font-semibold">{pub.goal} palavras em {pub.totalSkips > 1 ? `${sec} segundos, com ${pub.totalSkips} pules` : `${sec} segundos, com 1 pule`}. Uma palavra por pista, sem gesto.</p>
    </>
  );
}

function Playing({ pub }: { pub: TresPistasPublicState }) {
  const word = pub.word ?? '';
  const size = word.length > 14 ? 'text-[7.5rem]' : word.length > 10 ? 'text-[9.5rem]' : 'text-[13rem]';
  return (
    <>
      <motion.div key={pub.wordNo} initial={{ y: '-3rem', rotate: -2 }} animate={{ y: 0, rotate: 0 }} transition={{ type: 'spring', stiffness: 420, damping: 19 }}
        className="px px-foam flex flex-1 items-center justify-center overflow-hidden px-6 [--n:0.5rem]">
        <span className={`whitespace-nowrap font-display leading-none ${size}`} data-testid="palavra">{word}</span>
      </motion.div>
      <div className="flex h-[6.5rem] gap-2">
        <Worth wordMs={pub.wordMs} />
        <div className="px px-night flex w-[19rem] items-center justify-center gap-3" data-testid="acertos">
          <Icon name="check" size={2.4} className="text-lima" /><span className="font-display text-5xl leading-none">{pub.right}</span><span className="text-3xl font-semibold text-lilac">de {pub.goal}</span>
        </div>
        <div className="px px-night flex w-[19rem] items-center justify-center gap-3" data-testid="pules">
          <Icon name="arrow" size={2.4} className={pub.skipsLeft ? 'text-[#FF9A66]' : 'text-lilac'} /><span className="font-display text-5xl leading-none">{pub.skipsLeft}</span><span className="text-3xl font-semibold text-lilac">{pub.skipsLeft === 1 ? 'pule' : 'pules'}</span>
        </div>
      </div>
      <Words log={pub.log.slice(-5)} />
    </>
  );
}

/** What the word is worth right now, going down while they think. */
function Worth({ wordMs }: { wordMs: number }) {
  const left = useRemaining(FADE_MS - wordMs);
  return (
    <div className="px px-beer relative flex flex-1 items-center justify-center gap-4 overflow-hidden">
      <span className="absolute inset-y-0 right-0 bg-ink/25" style={{ width: `${100 - (left / FADE_MS) * 100}%` }} />
      <span className="relative text-3xl font-semibold">Vale</span><span className="relative font-display text-6xl leading-none tabular-nums">{worth(FADE_MS - left)}</span>
    </div>
  );
}

function Words({ log, center = false }: { log: PlayedWord[]; center?: boolean }) {
  return (
    <ul className={`flex min-h-[2.8rem] flex-wrap gap-x-7 gap-y-1 text-3xl font-semibold ${center ? 'justify-center' : 'ml-2'}`} aria-label="Palavras desta rodada">
      {log.map((w, i) => {
        const right = w.result === 'certo';
        return (
          <li key={`${i}-${w.word}`} className={`flex items-center gap-2.5 whitespace-nowrap ${right ? 'text-lima' : 'text-lilac'}`}>
            <Icon name={right ? 'check' : w.result === 'tempo' ? 'clock' : 'arrow'} size={1.6} label={right ? 'Acertou' : w.result === 'tempo' ? 'Acabou o tempo' : 'Pulou'} />
            {w.word}{right && <span className="font-display text-beer">{w.points}</span>}
          </li>
        );
      })}
    </ul>
  );
}

function Summary({ pub }: { pub: TresPistasPublicState }) {
  const { right, goal, bonus, giverName, guesserName, teams } = pub;
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-5 text-center">
      <motion.h2 initial={{ scale: 0.6 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 14 }}
        className="font-display text-[6.4rem] leading-none" style={{ color: !pub.turnPoints ? '#FF6A4D' : pub.turnTeam === null ? '#FFB51F' : TEAMS[pub.turnTeam].color }}>
        {pub.skipped ? 'Rodada pulada' : !pub.turnPoints ? 'Nenhum ponto' : `+${pub.turnPoints}${teams ? '' : ' para cada um'}`}
      </motion.h2>
      <p className="text-4xl font-bold">
        {pub.skipped ? 'A dupla estava sem sinal no celular.' : right === 0 ? `${giverName} e ${guesserName} não acertaram nenhuma` : `${giverName} e ${guesserName} acertaram ${right} de ${goal}`}
      </p>
      {bonus > 0 && <p className="px px-lima flex items-center gap-3 px-5 py-2 text-3xl font-bold"><Icon name="clock" size={2} />+{bonus} pelo tempo que sobrou</p>}
      <div className="flex max-h-[15rem] justify-center overflow-hidden"><Words log={pub.log.slice(-15)} center /></div>
    </div>
  );
}

function Ranking({ pub, players }: { pub: TresPistasPublicState; players: Player[] }) {
  const of = (p: Player) => pub.scores?.[p.id] ?? 0;
  const sorted = players.filter((p) => p.id in (pub.scores ?? {})).sort((a, b) => of(b) - of(a));
  return (
    <section className="px flex flex-1 flex-col overflow-hidden px-3 py-2.5 [--n:0.375rem]">
      <h3 className="mb-1.5 text-center font-display text-4xl leading-none text-beer">Ranking</h3>
      <ol className="flex flex-col">
        {sorted.slice(0, 10).map((p) => {
          const on = p.id === pub.giverId || p.id === pub.guesserId;
          return (
            <motion.li key={p.id} layout="position" data-testid={`rank-${p.name}`} className={`flex h-[3rem] items-center gap-2 px-1.5 text-2xl font-semibold ${on ? 'bg-beer text-ink' : ''}`}>
              <span className="w-7 text-right font-display text-3xl">{sorted.filter((o) => of(o) > of(p)).length + 1}</span>
              <Avatar avatarId={p.avatarId} size={2.4} />
              <span className="min-w-0 flex-1 truncate">{p.name}</span>
              <span className="font-display text-3xl">{of(p)}</span>
            </motion.li>
          );
        })}
      </ol>
    </section>
  );
}

function TeamScore({ t, total, pub }: { t: TeamIndex; total: number; pub: TresPistasPublicState }) {
  const on = pub.turnTeam === t && pub.subPhase !== 'fim_vez';
  return (
    <section className={`px flex flex-1 flex-col items-center justify-center gap-1 px-3 [--n:0.375rem] ${on ? 'text-ink' : ''}`} style={on ? { ['--bg' as string]: TEAMS[t].color } : undefined}>
      <div className="flex items-center gap-3"><Snack index={TEAMS[t].snack} size={3.4} /><h3 className="font-display text-4xl leading-none" style={on ? undefined : { color: TEAMS[t].color }}>{TEAMS[t].short}</h3></div>
      <motion.div key={total} initial={{ scale: 1.5 }} animate={{ scale: 1 }} className="font-display text-[5.4rem] leading-none" data-testid={`placar-${t}`}>{total}</motion.div>
      <div className="h-9 text-3xl font-semibold">{on ? (pub.subPhase === 'valendo' ? `+${pub.turnPoints}` : 'Na vez') : ''}</div>
    </section>
  );
}
