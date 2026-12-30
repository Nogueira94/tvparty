import { useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { MAX_ERRORS, MODULE_NAMES } from '@tv-party-games/shared';
import type { Player, PowderKegPublicState, PublicKeg } from '@tv-party-games/shared';
import { usePowderKeg } from './context.tsx';
import { clockText, useFuse } from './fuse.ts';
import { sfx } from '../../audio/sound.ts';
import { GameFrame } from '../../tv/components/GameFrame.tsx';
import { TeamsDrawn } from '../../tv/components/Teams.tsx';
import { Avatar } from '../../shared/components/Avatar.tsx';
import { Icon, Snack } from '../../shared/pixel/art.tsx';
import { Keg } from '../../shared/pixel/keg.tsx';
import { teamAt } from '../../theme/teams.ts';
import type { TeamScores } from '../../theme/teams.ts';

export default function PowderKegTV() {
  const { pub, room } = usePowderKeg();
  const players = room?.players ?? [];
  const waiting = pub.subPhase === 'teams' || pub.subPhase === 'intro';
  return (
    <GameFrame
      ownBoard
      progress={pub.subPhase === 'teams' ? 'Times sorteados' : `Rodada ${pub.round} de ${pub.totalRounds}`}
      timer={waiting ? { leftMs: pub.timeLeftMs, totalMs: pub.totalTimeMs } : null}
      badge={(p) => { const t = pub.teams.findIndex((x) => x.ids.includes(p.id)); return t < 0 ? null : <Snack index={teamAt(t).snack} size={1.9} />; }}
    >
      {pub.subPhase === 'teams' ? <TeamsDrawn teams={pub.teams as unknown as TeamScores} players={players} />
        : pub.subPhase === 'intro' ? <Intro pub={pub} players={players} />
        : (
          <>
            {pub.subPhase === 'end' && <Verdict pub={pub} />}
            {/* At the end Caneco speaks in the space the news had */}
            <div className={`flex min-h-0 flex-1 gap-5 ${pub.subPhase === 'end' ? 'mb-[3.4rem]' : ''}`}>
              {pub.teams.map((keg, t) => <Barrel key={t} keg={keg} team={t} pub={pub} players={players} />)}
            </div>
            {pub.subPhase === 'live' && <News pub={pub} players={players} />}
          </>
        )}
    </GameFrame>
  );
}

const nameOf = (players: Player[], id: string | null) => players.find((p) => p.id === id)?.name ?? '';

function Intro({ pub, players }: { pub: PowderKegPublicState; players: Player[] }) {
  const three = pub.teams.length > 2;
  return (
    <div className="flex flex-1 flex-col gap-4">
      <div className="flex gap-5">
        {pub.teams.map((keg, t) => (
          <motion.section key={t} initial={{ y: '-14rem', opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: t * 0.12, type: 'spring', stiffness: 210, damping: 19 }}
            aria-label={teamAt(t).name} className="px flex min-w-0 flex-1 flex-col gap-3 p-4 text-ink [--n:0.375rem]" style={{ ['--bg' as string]: teamAt(t).color }}>
            <h2 className={`flex items-center gap-3 whitespace-nowrap font-display leading-none ${three ? 'text-4xl' : 'text-5xl'}`}><Snack index={teamAt(t).snack} size={3.4} />{teamAt(t).name}</h2>
            <Part players={players} id={keg.barrelId} role="barrel" />
            {keg.manualIds.map((id) => <Part key={id} players={players} id={id} role="manual" half={keg.manualIds.length > 1} />)}
          </motion.section>
        ))}
      </div>
      <div className="flex max-w-[78rem] flex-1 flex-col justify-center gap-2">
        <p className="font-display text-6xl leading-none text-beer">{pub.kinds.length} módulos e {clockText(pub.fuseMs)} de pavio</p>
        <p className="text-[2.1rem] font-semibold leading-snug">{pub.round === 1 ? 'Sentem frente a frente. Quem está no barril conta o que vê, quem tem o manual diz o que fazer. Só não vale mostrar a tela!' : 'O manual mudou inteiro! Três erros e o barril explode.'}</p>
      </div>
    </div>
  );
}

function Part({ players, id, role, half = false }: { players: Player[]; id: string | null; role: 'barrel' | 'manual'; half?: boolean }) {
  const p = players.find((x) => x.id === id);
  if (!p) return null;
  return (
    <div className="px px-foam flex h-[6.4rem] min-w-0 items-center gap-3 px-3 [--n:0.25rem]">
      <Avatar avatarId={p.avatarId} size={4.8} connected={p.connected} />
      <span className="min-w-0 flex-1 leading-tight"><b className="block truncate text-3xl">{p.name}</b><span className="block truncate text-2xl">{role === 'barrel' ? 'no barril' : half ? 'metade do manual' : 'com o manual'}</span></span>
      <Keg art={role === 'barrel' ? 'keg' : 'manual'} size={4.6} />
    </div>
  );
}

/** Everything about a team that the other teams may know: never what is on the barrel or in the manual. */
function Barrel({ keg, team, pub, players }: { keg: PublicKeg; team: number; pub: PowderKegPublicState; players: Player[] }) {
  const three = pub.teams.length > 2, live = pub.subPhase === 'live', t = teamAt(team);
  const left = useFuse(keg, live), lit = keg.state === 'lit', hurry = lit && live && left <= 30_000;
  useTicking(live && lit && !keg.waiting ? Math.ceil(left / 1000 / keg.speed) : 99);
  return (
    <section aria-label={t.name} className="flex min-w-0 flex-1 flex-col gap-2" data-testid={`keg-${team}`} data-state={keg.state}>
      <div className="flex h-[4.4rem] shrink-0 items-center gap-4">
        <span className="px flex items-center gap-3 px-4 py-1.5 text-ink [--n:0.3rem]" style={{ ['--bg' as string]: t.color }}><Snack index={t.snack} size={2.8} /><span className="font-display text-4xl leading-none">{t.short}</span></span>
        <span className="flex-1" />
        {keg.gained > 0 && <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.9, type: 'spring' }} className="font-display text-4xl leading-none text-lime">+{keg.gained}</motion.span>}
        <span className="font-display text-[4.4rem] leading-none text-beer" data-testid={`score-${team}`}>{keg.score}</span>
      </div>

      <div className={`px px-night relative flex min-h-0 flex-1 flex-col justify-between overflow-hidden px-4 pb-3 pt-4 [--n:0.375rem] ${keg.state === 'boom' ? '[--bg:#4A1420]' : keg.state === 'disarmed' ? '[--bg:#1F4A2C]' : ''}`}>
        <div className={`flex min-h-0 flex-1 items-center justify-center ${three ? 'gap-3' : 'gap-8'}`}>
          <span className="shrink-0" style={hurry ? { animation: 'shake 0.2s steps(2) infinite' } : undefined}>
            {keg.state === 'boom'
              ? <motion.span className="block" initial={{ scale: 0.3 }} animate={{ scale: [0.3, 1.5, 1] }} transition={{ duration: 0.5 }}><Keg art="boom" size={three ? 13 : 18} label="Explodiu" /></motion.span>
              : <Keg art={keg.state === 'disarmed' || (!live && lit) ? 'safe' : 'keg'} size={three ? 12.5 : 17.5} />}
          </span>
          <div className={`flex min-w-0 flex-col items-center gap-3 ${three ? 'w-[17rem]' : 'w-[22rem]'}`}>
            {keg.state === 'boom' ? <Big three={three} className="text-ember">Cabum!</Big>
              : keg.state === 'disarmed' ? <Big three={three} className="text-lime">Desarmou!</Big>
              : <span role="timer" aria-label={`${clockText(left)} de pavio`} data-testid={`clock-${team}`} className={`bg-ink px-4 pb-1 pt-2 font-display leading-none tabular-nums ${three ? 'text-[6.4rem]' : 'text-[8rem]'} ${hurry ? 'text-ember' : 'text-beer'}`}>{clockText(left)}</span>}
            <span className="flex gap-2" role="img" aria-label={`${keg.errors} de ${MAX_ERRORS} erros`} data-testid={`errors-${team}`} data-n={keg.errors}>
              {Array.from({ length: MAX_ERRORS }, (_, i) => (
                <motion.span key={i} animate={{ scale: i < keg.errors ? [2.2, 1] : 1 }} className={`flex h-[3.4rem] w-[3.4rem] items-center justify-center bg-ink ${i < keg.errors ? 'text-ember' : 'text-lilac/25'}`}><Icon name="cross" size={2.2} /></motion.span>
              ))}
            </span>
            <span className={`h-[2rem] whitespace-nowrap font-semibold ${three ? 'text-[1.45rem]' : 'text-2xl'} ${keg.waiting ? 'text-cyan' : 'text-ember'}`}>
              {!live ? '' : keg.waiting ? 'Pavio parado: sem sinal' : lit && keg.speed > 1 ? `Pavio ${keg.errors > 1 ? 'bem ' : ''}mais rápido!` : ''}
            </span>
          </div>
        </div>

        <Rope part={lit || !live ? left / pub.fuseMs : 0} burning={lit && live && !keg.waiting} />

        <div className="mt-3 flex items-center justify-center gap-2" role="img" aria-label={`${keg.done} de ${pub.kinds.length} módulos desarmados`} data-testid={`done-${team}`} data-n={keg.done}>
          {pub.kinds.map((_, i) => (
            <span key={i} className={`px flex h-[2.7rem] w-[4rem] items-center justify-center [--n:0.2rem] ${i < keg.done ? 'px-lime' : ''}`}>
              {i < keg.done ? <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} className="flex"><Icon name="check" size={1.8} /></motion.span> : <Icon name="fire" size={1.6} className="text-amber" />}
            </span>
          ))}
        </div>
      </div>

      {live && (
        <ul className="flex shrink-0 gap-1">
          {[keg.barrelId, ...keg.manualIds.filter((id) => id !== keg.barrelId)].map((id) => {
            const p = players.find((x) => x.id === id);
            return p && (
              <li key={p.id} className="flex min-w-0 flex-1 items-center gap-2 bg-ink/45 px-2 py-1">
                <Icon name={id === keg.barrelId ? 'keg' : 'book'} size={1.9} className={id === keg.barrelId ? 'text-beer' : 'text-lilac'} label={id === keg.barrelId ? 'No barril' : 'Com o manual'} />
                <span className={`min-w-0 truncate font-semibold ${three && keg.ids.length > 2 ? 'text-[1.5rem]' : 'text-2xl'}`}>{p.name}</span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

const Big = ({ three, className, children }: { three: boolean; className: string; children: string }) => (
  <motion.strong initial={{ scale: 0.4, rotate: -8 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 11 }} className={`block whitespace-nowrap font-display font-normal leading-none ${children.length > 7 ? (three ? 'text-[3.8rem]' : 'text-[4.9rem]') : three ? 'text-[4.9rem]' : 'text-[6.4rem]'} ${className}`}>{children}</motion.strong>
);

/** The last ten seconds of whoever is about to blow up. */
function useTicking(seconds: number): void {
  const last = useRef(seconds);
  useEffect(() => {
    if (seconds < last.current && seconds > 0 && seconds <= 10) sfx.tick(seconds <= 4);
    last.current = seconds;
  }, [seconds]);
}

function Rope({ part, burning }: { part: number; burning: boolean }) {
  return (
    <div aria-hidden className="relative mr-3 h-[1.3rem] shrink-0 border-[0.25rem] border-ink bg-ink">
      <div className="absolute inset-y-0 left-0 transition-[width] duration-100 ease-linear" style={{ width: `${Math.min(1, part) * 100}%`, background: 'repeating-linear-gradient(115deg, #D9A05A 0 0.7rem, #A8722F 0.7rem 1.1rem)' }}>
        {burning && part > 0 && <span className="absolute -right-[1.7rem] -top-[1.35rem]" style={{ animation: 'hop 0.3s steps(2) infinite' }}><Keg art="spark" size={3.4} /></span>}
      </div>
    </div>
  );
}

function News({ pub, players }: { pub: PowderKegPublicState; players: Player[] }) {
  const last = pub.news[pub.news.length - 1];
  const who = last && nameOf(players, last.byId), name = last?.module ? MODULE_NAMES[last.module] : '';
  const text = !last ? 'Conversem! Quem está no barril conta o que vê.' : last.kind === 'solved' ? `${who} desarmou: ${name}` : last.kind === 'error' ? `${who} errou em: ${name}` : last.kind === 'boom' ? `O barril do ${teamAt(last.team).name} explodiu!` : '';
  return (
    <div className="mt-1.5 flex h-[3rem] max-w-[88rem] shrink-0 items-center overflow-hidden" aria-label="O que aconteceu">
      <motion.p key={last?.n ?? 0} initial={{ x: '3rem', opacity: 0 }} animate={{ x: 0, opacity: 1 }} className={`flex min-w-0 items-center gap-3 text-[1.9rem] font-semibold ${!last ? 'text-lilac' : last.kind === 'solved' ? 'text-lime' : 'text-[#FF8A6B]'}`}>
        {last && <Snack index={teamAt(last.team).snack} size={2.2} />}<span className="truncate">{text}</span>
      </motion.p>
    </div>
  );
}

function Verdict({ pub }: { pub: PowderKegPublicState }) {
  const { winner, wonBy } = pub;
  return (
    <motion.h2 initial={{ y: '-6rem', opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.7, type: 'spring', stiffness: 220, damping: 17 }} className="mb-3 truncate text-center font-display text-[4.6rem] leading-none" data-testid="verdict" style={{ color: winner === null ? '#FF6A4D' : teamAt(winner).color }}>
      {winner === null ? 'Foi tudo pelos ares!' : wonBy === 'disarmed' ? `${teamAt(winner).name} desarmou primeiro!` : `Só sobrou o ${teamAt(winner).name}!`}
    </motion.h2>
  );
}
