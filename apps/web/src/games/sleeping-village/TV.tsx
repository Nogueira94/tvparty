import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import type { Player } from '@tv-party-games/shared';
import { useSleepingVillage } from './context.tsx';
import { GameFrame } from '../../tv/components/GameFrame.tsx';
import { DoneBadge } from '../../tv/components/PlayersBar.tsx';
import { Avatar } from '../../shared/components/Avatar.tsx';
import { Icon } from '../../shared/pixel/art.tsx';
import { RoleSprite, Tomb, Village } from '../../shared/pixel/village.tsx';
import { ROLES, ROLE_ORDER, WINNER_TITLE } from '../../types/sleeping-village.ts';
import { hourOf, narrate } from './narration.ts';
import { sfx } from '../../audio/sound.ts';
import type { SleepingVillageFace, SleepingVillagePublicState, SleepingVillageRole } from '../../types/sleeping-village.ts';

const PROGRESS: Record<SleepingVillagePublicState['subPhase'], (n: number) => string> = {
  roles: () => 'Papéis secretos',
  night: (n) => `Noite ${n}`,
  spirits: (n) => `Noite ${n}`,
  announcement: (n) => `Dia ${n}`,
  hunter: (n) => `Dia ${n}`,
  debate: (n) => `Dia ${n}`,
  voting: (n) => `Dia ${n}`,
  end: () => 'Fim da história',
};

export default function SleepingVillageTV() {
  const { pub, room } = useSleepingVillage();
  const players = room?.players ?? [];
  const phase = pub.subPhase;
  const alive = (id: string) => pub.aliveIds.includes(id);
  const hour = hourOf(pub);
  const line = narrate(pub).text;
  const crowded = phase === 'end' && players.length > 8; // the whole cast needs the room of the houses
  const ids = [...pub.aliveIds, ...pub.dead.map((d) => d.id)];
  const houses = players.filter((p) => ids.includes(p.id)).map((p) => ({ id: p.id, alive: alive(p.id) }));

  return (
    <GameFrame
      ownBoard
      progress={PROGRESS[phase](pub.night)}
      timer={phase === 'end' || phase === 'announcement' ? null : { leftMs: pub.timeLeftMs, totalMs: pub.totalTimeMs }}
      dim={(p) => !alive(p.id) && phase !== 'end'}
      lit={(p) => p.id === pub.hunterId}
      badge={(p) => {
        if (phase === 'end') return null;
        if (!alive(p.id)) return <span className="text-lilac"><Icon name="ghost" size={1.9} label="Fora do jogo" /></span>;
        return pub.doneIds.includes(p.id) ? <DoneBadge /> : null;
      }}
    >
      <div className="px relative flex-1 overflow-hidden [--n:0.375rem]">
        <Village hour={hour} houses={crowded ? [] : houses} />
        <Narrator key={line} text={line} elapsedMs={phase === 'end' ? 0 : pub.totalTimeMs - pub.timeLeftMs} />
        <div className={`absolute inset-x-0 ${crowded ? 'bottom-[2rem]' : 'bottom-[9rem]'} top-[8.5rem] flex flex-col items-center justify-center gap-3 px-10 text-center ${hour === 'day' ? 'text-ink' : ''}`}>
          <Scene pub={pub} players={players} />
        </div>
      </div>
    </GameFrame>
  );
}

const LETTER_MS = 42;

/** Writes the story letter by letter. A TV that reloads picks it up where the phase is. */
function Narrator({ text, elapsedMs }: { text: string; elapsedMs: number }) {
  const still = useReducedMotion();
  const [shown, setShown] = useState(() => (still ? text.length : Math.min(text.length, Math.floor(Math.max(0, elapsedMs - 900) / LETTER_MS))));
  const done = shown >= text.length;

  useEffect(() => {
    if (done) return;
    // A breath after each sentence
    const pause = /[.!?]/.test(text[shown - 1] ?? '') ? 380 : text[shown - 1] === ',' ? 160 : LETTER_MS;
    const id = setTimeout(() => {
      if (shown % 2 === 0 && text[shown] !== ' ') sfx.type();
      setShown(shown + 1);
    }, pause);
    return () => clearTimeout(id);
  }, [shown, done, text]);

  return (
    <div className="px px-night absolute left-[2.5rem] right-[17rem] top-[1.75rem] z-10 flex h-[6.75rem] items-center px-6 text-left [--n:0.375rem]" role="status" data-testid="narrator">
      <p className="sr-only">{text}</p>
      <p aria-hidden className="text-[2.3rem] font-semibold leading-tight text-foam">
        {text.slice(0, shown)}
        <span className={`inline-block h-[1em] w-0 align-[-0.12em] ${done ? 'invisible' : ''}`}><span className="block h-full w-[0.5rem] bg-beer" /></span>
        <span className="invisible">{text.slice(shown)}</span>
      </p>
    </div>
  );
}

function Scene({ pub, players }: { pub: SleepingVillagePublicState; players: Player[] }) {
  switch (pub.subPhase) {
    case 'roles':
      return (
        <>
          <Title>Quem mora na aldeia?</Title>
          <div className="flex gap-3">
            {ROLE_ORDER.filter((r) => pub.counts[r] > 0).map((r, i) => (
              <motion.div key={r} initial={{ y: '-20rem' }} animate={{ y: 0 }} transition={{ delay: i * 0.12, type: 'spring', stiffness: 260, damping: 19 }}
                className="px flex w-[17.5rem] flex-col items-center gap-1 px-3 pb-3 pt-3 text-ink" style={{ ['--bg' as string]: ROLES[r].color }}>
                <RoleSprite role={r} size={6.5} />
                <span className="font-display text-[1.9rem] leading-none">{pub.counts[r]} {pub.counts[r] > 1 ? ROLES[r].plural : ROLES[r].name}</span>
                <span className="text-[1.5rem] font-semibold leading-tight">{SHORT[r]}</span>
              </motion.div>
            ))}
          </div>
        </>
      );
    case 'night':
      return (
        <>
          <Title>A aldeia dorme…</Title>
          <Text>Todo mundo escolhe alguém no celular, para ninguém desconfiar.</Text>
        </>
      );
    case 'spirits':
      return (
        <>
          <motion.div animate={{ y: ['0rem', '-1rem', '0rem'] }} transition={{ duration: 2.4, repeat: Infinity }} className="flex gap-6 text-foam">
            {pub.dead.slice(-6).map((d) => <Icon key={d.id} name="ghost" size={5.5} />)}
          </motion.div>
          <Title>Os mortos sussurram</Title>
          <Text>A cartomante perguntou se alguém é lobo.</Text>
        </>
      );
    case 'announcement':
      return <News pub={pub} players={players} />;
    case 'hunter': {
      const hunter = players.find((p) => p.id === pub.hunterId);
      return (
        <>
          <RoleSprite role="hunter" size={11} />
          <Title>O último tiro</Title>
          <Text>{hunter?.name ?? 'O caçador'} está mirando…</Text>
        </>
      );
    }
    case 'debate':
      return (
        <>
          <Title dark>Quem é o lobo?</Title>
          <Text>{pub.aliveIds.length} vivos. {wolvesLeft(pub)}</Text>
          <Fallen dead={pub.dead} />
        </>
      );
    case 'voting':
      return (
        <>
          <Title>Quem sai da aldeia?</Title>
          <Text>{pub.doneIds.length} de {pub.aliveIds.length} já votaram. Em caso de empate, ninguém sai.</Text>
          <Fallen dead={pub.dead} />
        </>
      );
    case 'end':
      return pub.winner && pub.everyone ? (
        <>
          <Title>{WINNER_TITLE[pub.winner]}</Title>
          <Cast everyone={pub.everyone} pub={pub} players={players} />
        </>
      ) : null;
  }
}

const SHORT: Record<SleepingVillageRole, string> = {
  wolf: 'Ataca de noite',
  seer: 'Fala com os mortos',
  hunter: 'Morre atirando',
  fool: 'Quer ser votado',
  villager: 'Caça os lobos',
};

function wolvesLeft(pub: SleepingVillagePublicState): string {
  const n = pub.counts.wolf - pub.dead.filter((d) => d.role === 'wolf').length;
  return n === 1 ? 'Tem um lobo entre eles.' : `Tem ${n} lobos entre eles.`;
}

function News({ pub, players }: { pub: SleepingVillagePublicState; players: Player[] }) {
  const { victim, cause, gone, votes } = pub.news ?? { victim: null, cause: 'wolves', gone: [], votes: null };
  const day = cause === 'wolves';
  const nobody = { wolves: 'Ninguém morreu!', vote: 'Ninguém sai hoje', shot: 'Ninguém mais morre' }[cause];
  return (
    <>
      {victim ? (
        <div className="flex items-center gap-8">
          <motion.div initial={{ y: '-14rem' }} animate={{ y: 0 }} transition={{ delay: 0.9, type: 'spring', stiffness: 260, damping: 15 }} className="relative">
            <Tomb size={votes ? 12 : 15} />
          </motion.div>
          <div className="text-left">
            <div className="flex items-center gap-4"><Avatar avatarId={players.find((p) => p.id === victim.id)?.avatarId ?? 'ghost'} size={6.5} /><h2 className="max-w-[40rem] truncate font-display text-[5rem] leading-none">{victim.name}</h2></div>
            <p className="mb-3 mt-1 text-3xl font-semibold">{{ wolves: 'não escapou dos lobos', vote: 'saiu por decisão da aldeia', shot: 'levou o último tiro' }[cause]}</p>
            <motion.div initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ delay: 2.4 }}
              className="px inline-flex items-center gap-4 px-5 py-2 text-ink" style={{ ['--bg' as string]: ROLES[victim.role].color }}>
              <RoleSprite role={victim.role} size={4.6} /><span className="font-display text-5xl leading-none">Era {ROLES[victim.role].name.toLowerCase()}</span>
            </motion.div>
          </div>
        </div>
      ) : <Title dark={day}>{nobody}</Title>}
      {gone.length > 0 && <Text>{gone.map((g) => `${g.name} (${ROLES[g.role].name.toLowerCase()})`).join(' e ')} {gone.length > 1 ? 'foram' : 'foi'} embora da aldeia.</Text>}
      {votes && <Votes votes={votes} players={players} />}
    </>
  );
}

function Votes({ votes, players }: { votes: Record<string, string | null>; players: Player[] }) {
  const name = (id: string) => players.find((p) => p.id === id)?.name ?? '?';
  const tally = new Map<string | null, string[]>();
  for (const [voter, target] of Object.entries(votes)) tally.set(target, [...(tally.get(target) ?? []), voter]);
  const rows = [...tally].sort((a, b) => b[1].length - a[1].length).slice(0, 4);
  const face = (id: string) => players.find((p) => p.id === id)?.avatarId ?? 'ghost';
  if (!rows.length) return <Text>Ninguém votou.</Text>;
  return (
    <ul className="flex max-w-full flex-wrap justify-center gap-1" aria-label="Votos">
      {rows.map(([target, voters]) => (
        <li key={target ?? 'ninguem'} className="px px-night flex items-center gap-3 px-4 py-1.5 [--n:0.1875rem]">
          <span className="font-display text-4xl text-beer">{voters.length}</span>
          <span className="max-w-[14rem] truncate text-2xl font-bold">{target ? name(target) : 'Ninguém'}</span>
          <span className="flex">{voters.slice(0, 8).map((v) => <Avatar key={v} avatarId={face(v)} size={2.4} />)}</span>
        </li>
      ))}
    </ul>
  );
}

function Fallen({ dead }: { dead: SleepingVillageFace[] }) {
  if (!dead.length) return null;
  return (
    <ul className="flex max-w-full flex-wrap justify-center gap-0.5" aria-label="Quem já saiu">
      {dead.slice(-10).map((d) => (
        <li key={d.id} className="px px-night flex items-center gap-2 px-3 py-1 [--n:0.1875rem]">
          <RoleSprite role={d.role} size={2.8} /><span className="max-w-[12rem] truncate text-2xl font-semibold text-foam">{d.name}</span>
        </li>
      ))}
    </ul>
  );
}

export function Cast({ everyone, pub, players }: { everyone: SleepingVillageFace[]; pub: SleepingVillagePublicState; players: Player[] }) {
  const many = everyone.length > 8;
  const order = [...everyone].sort((a, b) => ROLE_ORDER.indexOf(a.role) - ROLE_ORDER.indexOf(b.role));
  return (
    <div className={`grid gap-1 ${many ? 'grid-cols-8' : 'grid-flow-col'}`}>
      {order.map((f, i) => {
        const won = ROLES[f.role].team === pub.winner;
        return (
          <motion.div key={f.id} initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ delay: 0.2 + i * 0.06 }}
            className={`px flex w-[12rem] flex-col items-center text-ink ${many ? 'pb-1 pt-1.5 [--n:0.1875rem]' : 'gap-1 pb-2 pt-3'} ${won ? '' : 'opacity-70'}`} style={{ ['--bg' as string]: ROLES[f.role].color }}>
            <div className="flex items-end gap-1">
              <RoleSprite role={f.role} size={many ? 4 : 6} />
              <Avatar avatarId={players.find((p) => p.id === f.id)?.avatarId ?? 'ghost'} size={many ? 2.4 : 3.2} />
            </div>
            <span className="w-full truncate px-2 text-center text-2xl font-bold leading-tight">{f.name}</span>
            <span className="whitespace-nowrap text-[1.5rem] font-semibold leading-tight">{ROLES[f.role].name}</span>
          </motion.div>
        );
      })}
    </div>
  );
}

function Title({ dark = false, children }: { dark?: boolean; children: ReactNode }) {
  const size = 'text-[6rem] leading-none';
  return dark ? <h2 className={`font-display leading-none ${size}`}>{children}</h2>
    : <h2 className={`extrude font-display leading-none text-foam ${size}`} style={{ ['--side' as string]: '#6B3FB0' }}>{children}</h2>;
}
const Text = ({ children }: { children: ReactNode }) => <p className="max-w-[80rem] text-[2.1rem] font-semibold leading-snug">{children}</p>;
