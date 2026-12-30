import { AnimatePresence, motion } from 'framer-motion';
import type { Player } from '@tv-party-games/shared';
import { useGuardanapo } from './context.tsx';
import { Mask } from './Mask.tsx';
import { useRoomStore } from '../../stores/room.store.ts';
import { GameFrame } from '../../tv/components/GameFrame.tsx';
import { DoneBadge } from '../../tv/components/PlayersBar.tsx';
import { TeamBand, TeamsDrawn } from '../../tv/components/Teams.tsx';
import { Avatar } from '../../shared/components/Avatar.tsx';
import { Icon, Snack } from '../../shared/pixel/art.tsx';
import { LiveDrawing, Napkin } from '../../shared/drawing/Napkin.tsx';
import { TEAMS } from '../../theme/teams.ts';
import { counts } from '../../types/guardanapo.ts';
import type { GuardanapoPublicState } from '../../types/guardanapo.ts';

interface Part { pub: GuardanapoPublicState; players: Player[] }

export default function GuardanapoTV() {
  const { pub, room } = useGuardanapo();
  const players = room?.players ?? [];
  const over = pub.subPhase === 'fim';
  const hit = (id: string) => pub.hits.some((h) => h.id === id);

  return (
    <GameFrame
      ownBoard
      progress={pub.subPhase === 'times' ? 'Times sorteados' : `Desenho ${pub.turn + 1} de ${pub.totalTurns}`}
      timer={over ? null : { leftMs: pub.timeLeftMs, totalMs: pub.totalTimeMs }}
      lit={(p) => p.id === pub.drawerId || hit(p.id)}
      badge={(p) => (
        p.id === pub.drawerId ? <span className="text-beer"><Icon name="pencil" size={2} label="Desenhando" /></span>
          : hit(p.id) ? <DoneBadge />
          : pub.teams ? <Snack index={TEAMS[pub.teams[0].ids.includes(p.id) ? 0 : 1].snack} size={1.9} /> : null
      )}
    >
      {pub.subPhase === 'times' && pub.teams ? <TeamsDrawn teams={pub.teams} players={players} /> : (
        <div className="flex min-h-0 flex-1 gap-9">
          <motion.div key={pub.turn} initial={{ y: '-50rem', rotate: -8 }} animate={{ y: 0, rotate: 0 }} transition={{ type: 'spring', stiffness: 120, damping: 16 }}>
            <Napkin className="w-[43.5rem]"><Drawn turn={pub.turn} name={pub.drawerName ?? ''} /></Napkin>
          </motion.div>
          <div className="flex min-w-0 flex-1 flex-col gap-4 pb-[5.5rem]">
            {pub.subPhase === 'escolha' && <Choosing pub={pub} players={players} />}
            {pub.subPhase === 'desenho' && <Guessing pub={pub} players={players} />}
            {over && <Summary pub={pub} players={players} />}
          </div>
        </div>
      )}
    </GameFrame>
  );
}

const NOTHING: never[] = [];
/** On its own, so that a stroke redraws the paper and nothing else. */
function Drawn({ turn, name }: { turn: number; name: string }) {
  const ops = useRoomStore((s) => (s.drawing?.turn === turn ? s.drawing.ops : NOTHING));
  return <LiveDrawing ops={ops} label={`Desenho de ${name}`} />;
}

function Choosing({ pub, players }: Part) {
  const drawer = players.find((p) => p.id === pub.drawerId);
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
      {drawer && <Avatar avatarId={drawer.avatarId} size={12} connected={drawer.connected} />}
      <h2 className="w-full truncate font-display text-7xl leading-none" style={pub.turnTeam === null ? undefined : { color: TEAMS[pub.turnTeam].color }}>{pub.drawerName} vai desenhar</h2>
      <p className="text-3xl font-semibold text-beer">{drawer?.connected === false ? 'Acorde seu celular!' : 'Está escolhendo uma das 3 palavras'}</p>
      <p className="text-3xl text-lilac">{pub.category ? `Categoria: ${pub.category}` : 'Os outros: celular na mão e olho no guardanapo'}</p>
    </div>
  );
}

function Guessing({ pub, players }: Part) {
  const drawer = players.find((p) => p.id === pub.drawerId);
  const rows = pub.teams ? 3 : 5;
  const find = (id: string) => players.find((p) => p.id === id);
  // The last ones to get it are the news
  const hits = pub.hits.map((h, i) => ({ ...h, place: i + 1 }));
  const shown = hits.length > rows ? [...hits.slice(0, rows - 1), hits[hits.length - 1]!] : hits;
  return (
    <>
      <div className="flex items-center gap-4">
        {drawer && <Avatar avatarId={drawer.avatarId} size={6} connected={drawer.connected} />}
        <div className="min-w-0 flex-1 leading-tight">
          <div className="truncate text-4xl font-bold">{pub.drawerName}</div>
          <div className="text-2xl text-lilac">{drawer?.connected === false ? 'está sem sinal, mas o palpite vale' : 'está desenhando'}</div>
        </div>
        <span className="px shrink-0 px-5 py-3 font-display text-4xl leading-none text-[#8FBCFF]" data-testid="categoria">{pub.category}</span>
      </div>
      <div className={`px px-foam flex items-center justify-center [--n:0.375rem] ${pub.teams ? 'h-[8rem]' : 'h-[9.5rem]'}`}>
        <Mask mask={pub.mask ?? ''} width={62} most={4.6} />
      </div>
      {pub.teams && <TeamBand teams={pub.teams} gains={pub.teamPoints!} />}
      <div className="grid min-h-0 flex-1 grid-cols-2 gap-6">
        <section aria-label="Quem acertou" className="min-w-0">
          <h3 className="font-display text-4xl leading-tight text-lima" data-testid="acertos">{pub.hits.length} de {pub.guessers} acertaram</h3>
          <ol>
            {shown.map((h) => (
              <motion.li key={h.id} initial={{ x: '-3rem', opacity: 0 }} animate={{ x: 0, opacity: 1 }} className="flex h-[3.1rem] items-center gap-2.5 text-2xl font-semibold">
                <span className="w-9 text-right font-display text-3xl text-lilac">{h.place}</span>
                <Avatar avatarId={find(h.id)?.avatarId ?? 'ghost'} size={2.6} />
                <span className="min-w-0 flex-1 truncate">{find(h.id)?.name}</span>
                {counts(pub, h.id) ? <span className="font-display text-3xl text-beer">+{h.points}</span> : <span className="text-xl text-lilac">não soma</span>}
              </motion.li>
            ))}
          </ol>
        </section>
        <section aria-label="Palpites errados" className="min-w-0">
          <h3 className="font-display text-4xl leading-tight text-lilac">Não é…</h3>
          <ul>
            <AnimatePresence initial={false}>
              {[...pub.wrong].reverse().slice(0, rows).map((w) => (
                <motion.li key={w.n} layout="position" initial={{ x: '3rem', opacity: 0 }} animate={{ x: 0, opacity: 1 }} className="flex h-[3.1rem] items-center gap-2.5 text-2xl">
                  <Avatar avatarId={find(w.id)?.avatarId ?? 'ghost'} size={2.6} /><span className="min-w-0 flex-1 truncate font-semibold">{w.text}</span>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        </section>
      </div>
    </>
  );
}

function Summary({ pub, players }: Part) {
  const word = pub.word ?? '';
  const size = word.length > 18 ? 'text-6xl' : word.length > 11 ? 'text-7xl' : 'text-[6.6rem]';
  const n = pub.hits.length;
  return (
    <>
      <div className="flex flex-col items-center gap-1 text-center">
        <p className="text-3xl text-lilac">{pub.skipped ? `${pub.drawerName} está sem sinal no celular` : 'Era'}</p>
        <motion.h2 initial={{ scale: 0.6 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 14 }} className={`w-full truncate font-display leading-none text-beer ${size}`} data-testid="palavra">
          {pub.skipped ? 'Desenho pulado' : word}
        </motion.h2>
        {!pub.skipped && (
          <p className="text-3xl font-semibold">
            {n === 0 ? 'Ninguém acertou' : n === pub.guessers ? 'Todo mundo acertou' : `${n} de ${pub.guessers} acert${n === 1 ? 'ou' : 'aram'}`}
            {pub.drawerPoints > 0 && <>. <span className="text-beer">+{pub.drawerPoints}</span> pelo desenho</>}
          </p>
        )}
      </div>
      {pub.teams ? (
        <>
          <TeamBand teams={pub.teams} gains={pub.teamPoints!} big="neste desenho" />
          <p className="text-center text-2xl text-lilac">{pub.counted === 1 ? 'Conta o melhor palpite de cada time.' : `Contam os ${pub.counted} melhores palpites de cada time.`}</p>
        </>
      ) : <Ranking pub={pub} players={players} />}
    </>
  );
}

function Ranking({ pub, players }: Part) {
  const of = (p: Player) => pub.scores?.[p.id] ?? 0;
  const won = (p: Player) => (p.id === pub.drawerId ? pub.drawerPoints : pub.hits.find((h) => h.id === p.id)?.points ?? 0);
  const sorted = players.filter((p) => p.id in (pub.scores ?? {})).sort((a, b) => of(b) - of(a)).slice(0, 14);
  const half = Math.max(5, Math.ceil(sorted.length / 2));
  return (
    <section aria-label="Ranking" className="px flex min-h-0 gap-6 overflow-hidden px-5 py-3 [--n:0.375rem]">
      {[sorted.slice(0, half), sorted.slice(half)].filter((c) => c.length).map((column, k) => (
        <ol key={k} className="min-w-0 flex-1">
          {column.map((p) => (
            <motion.li key={p.id} layout="position" data-testid={`rank-${p.name}`} className="flex h-[3rem] items-center gap-2.5 text-2xl font-semibold">
              <span className="w-8 text-right font-display text-3xl text-lilac">{sorted.filter((o) => of(o) > of(p)).length + 1}</span>
              <Avatar avatarId={p.avatarId} size={2.5} />
              <span className="min-w-0 flex-1 truncate">{p.name}</span>
              {p.id === pub.drawerId && <Icon name="pencil" size={1.4} className="text-beer" label="Desenhou" />}
              {won(p) > 0 && <span className="text-xl text-lima">+{won(p)}</span>}
              <span className="font-display text-3xl text-beer" data-testid="total">{of(p)}</span>
            </motion.li>
          ))}
        </ol>
      ))}
    </section>
  );
}
