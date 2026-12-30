import { motion } from 'framer-motion';
import type { Player } from '@tv-party-games/shared';
import { Avatar } from '../../shared/components/Avatar.tsx';
import { Icon, Snack } from '../../shared/pixel/art.tsx';
import { bestTeam, teamAt, teamOf, TEAMS } from '../../theme/teams.ts';
import type { TeamScores } from '../../theme/teams.ts';
import { PlayersBar } from './PlayersBar.tsx';

/** Who plays with whom, before the first turn. */
export function TeamsDrawn({ teams, players }: { teams: TeamScores; players: Player[] }) {
  return (
    <div className="flex flex-1 items-center gap-6">
      {teams.map((team, t) => {
        const members = players.filter((p) => team.ids.includes(p.id));
        const many = members.length > 6;
        return (
          <motion.section key={t} initial={t === 1 && teams.length > 2 ? { y: '30rem' } : { x: t ? '30rem' : '-30rem' }} animate={{ x: 0, y: 0 }} transition={{ type: 'spring', stiffness: 170, damping: 20 }}
            className="px flex min-h-[31rem] flex-1 flex-col items-center p-5 text-ink [--n:0.375rem]" style={{ ['--bg' as string]: teamAt(t).color }}>
            <div className="mb-4 flex items-center gap-4"><Snack index={teamAt(t).snack} size={5} /><h2 className={`whitespace-nowrap font-display leading-none ${teams.length > 2 ? 'text-5xl' : 'text-6xl'}`}>{teamAt(t).name}</h2></div>
            <ul className="flex flex-1 flex-wrap content-center justify-center gap-x-3 gap-y-3">
              {members.map((p) => (
                <li key={p.id} className={`flex flex-col items-center ${many ? 'w-[9rem]' : 'w-[14rem]'}`}>
                  <Avatar avatarId={p.avatarId} size={many ? 5.5 : 7} connected={p.connected} />
                  <span className="mt-1 w-full truncate text-center text-2xl font-bold">{p.name}</span>
                </li>
              ))}
            </ul>
          </motion.section>
        );
      })}
    </div>
  );
}

/** Both scores side by side; `big` says when these points were made. */
export function TeamBand({ teams, gains, big }: { teams: TeamScores; gains: [number, number]; big?: string }) {
  return (
    <div className="flex gap-3">
      {([0, 1] as const).map((t) => (
        <section key={t} aria-label={TEAMS[t].name} className={`px flex min-w-0 flex-1 items-center gap-3 px-4 text-ink [--n:0.375rem] ${big ? 'h-[13rem] flex-col justify-center' : 'h-[4.6rem]'}`} style={{ ['--bg' as string]: TEAMS[t].color }}>
          <span className="flex items-center gap-3"><Snack index={TEAMS[t].snack} size={3} /><span className="font-display text-4xl leading-none">{TEAMS[t].short}</span></span>
          {!big && <span className="flex-1" />}
          {gains[t] > 0 && !big && <span className="text-2xl font-bold">+{gains[t]}</span>}
          <motion.span key={teams[t].score} initial={{ scale: big ? 1.4 : 1 }} animate={{ scale: 1 }} className={`font-display leading-none ${big ? 'text-[5.4rem]' : 'text-5xl'}`} data-testid={`score-${t}`}>{teams[t].score}</motion.span>
          {big && <span className="text-2xl font-bold">+{gains[t]} {big}</span>}
        </section>
      ))}
    </div>
  );
}

/** The end of any game won by a team. */
export function TeamsFinal({ teams, players, counter }: { teams: TeamScores; players: Player[]; counter: number }) {
  const best = bestTeam(teams);
  return (
    <>
      <div className="absolute left-10 top-[9rem] flex w-[88rem] flex-col items-center gap-7">
        <h1 className="extrude font-display text-[6.6rem] leading-none" style={{ color: best === null ? '#FFF4DC' : teamAt(best).color, ['--side' as string]: '#A8441C' }}>
          {best === null ? 'Deu empate!' : `${teamAt(best).name} venceu!`}
        </h1>
        <div className="flex items-end gap-5">
          {teams.map((team, t) => (
            <motion.section key={t} initial={{ y: '30rem' }} animate={{ y: 0 }} transition={{ delay: t === best ? 0.6 : 0.2, type: 'spring', stiffness: 170, damping: 18 }}
              className={`px flex flex-col items-center gap-2 p-5 text-ink [--n:0.375rem] ${teams.length > 2 ? 'w-[25rem]' : 'w-[30rem]'}`} style={{ ['--bg' as string]: teamAt(t).color, height: t === best ? '23rem' : '19rem' }}>
              {t === best && <Icon name="crown" size={3.6} />}
              <Snack index={teamAt(t).snack} size={6} />
              <h2 className="whitespace-nowrap font-display text-4xl leading-none">{teamAt(t).name}</h2>
              <div className="font-display text-[5.4rem] leading-none">{team.score}</div>
            </motion.section>
          ))}
        </div>
      </div>
      <PlayersBar players={players} counter={counter} max={7} lit={(p) => best !== null && teams[best]!.ids.includes(p.id)}
        badge={(p) => <Snack index={teamAt(Math.max(0, teamOf(teams, p.id))).snack} size={1.9} />} />
    </>
  );
}
