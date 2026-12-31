import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { Player, StopCard } from '@tv-party-games/shared';
import { stopTheme } from '@tv-party-games/shared';
import { namesOf, useStop } from './context.tsx';
import { ANSWERS_AT, LetterTile, ThemeTile } from './look.tsx';
import { useRoomStore } from '../../stores/room.store.ts';
import { useStage } from '../../hooks/useStage.ts';
import { GameFrame } from '../../tv/components/GameFrame.tsx';
import { DoneBadge } from '../../tv/components/PlayersBar.tsx';
import { Avatar } from '../../shared/components/Avatar.tsx';
import { Icon } from '../../shared/pixel/art.tsx';

export default function StopTV() {
  const { pub } = useStop();
  const { subPhase, trial } = pub;
  const judged = trial && (subPhase === 'voting' || subPhase === 'verdict') ? pub.cards?.find((c) => c.id === trial.picked[trial.at]) : undefined;
  const timed = subPhase !== 'spin' && subPhase !== 'verdict' && subPhase !== 'over';
  return (
    <GameFrame
      progress={`Rodada ${pub.round} de ${pub.totalRounds}`}
      timer={timed ? { leftMs: pub.timeLeftMs, totalMs: pub.totalTimeMs } : null}
      lit={(p) => (judged ? judged.ids.includes(p.id) : subPhase === 'accusing' ? trial?.byId === p.id : pub.doneIds.includes(p.id))}
      badge={(p) => (subPhase === 'accusing' && trial?.byId === p.id ? <span className="px flex p-1 text-ink [--bg:#FF6A4D] [--n:0.125rem]"><Icon name="siren" size={1.6} label="Está acusando" /></span>
        : pub.doneIds.includes(p.id) || (subPhase === 'voting' && trial?.votedIds.includes(p.id)) ? <DoneBadge /> : null)}
    >
      {subPhase === 'spin' || subPhase === 'writing' ? <Draw key={pub.round} /> : judged ? <Judge key={`${pub.round}-${judged.id}`} card={judged} /> : <Answers key={`answers-${pub.round}`} />}
    </GameFrame>
  );
}

// ─── The theme and the letter ────────────────────────────────────────────────

const REEL = 'ABCDEFGHIJLMNOPRSTUV';

/** Only for show: the server says which letter it is once it stops. */
function useReel(spinning: boolean): string {
  const [at, setAt] = useState(() => Math.floor(Math.random() * REEL.length));
  useEffect(() => {
    if (!spinning) return;
    let wait = 60, id: ReturnType<typeof setTimeout>;
    const step = () => { setAt((n) => (n + 7) % REEL.length); wait *= 1.07; id = setTimeout(step, wait); };
    id = setTimeout(step, wait);
    return () => clearTimeout(id);
  }, [spinning]);
  return REEL[at]!;
}

function Draw() {
  const { pub, players } = useStop();
  const theme = stopTheme(pub.theme), reel = useReel(pub.letter === null), here = players.filter((p) => p.connected).length;
  return (
    <div className="flex flex-1 items-center justify-center gap-16">
      <div className="flex min-w-0 max-w-[70rem] flex-col items-center gap-6 text-center">
        <motion.div initial={{ scale: 0, rotate: -25 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 14 }}><ThemeTile theme={pub.theme} size={13} notch={0.5} /></motion.div>
        <div>
          <h2 className="extrude font-display text-[7rem] leading-[0.95] text-beer">{theme.name}</h2>
          <p className="mt-4 text-[2.4rem] leading-tight text-lilac">{theme.hint}</p>
        </div>
        <p className="h-10 text-3xl font-semibold" role="status">
          {pub.letter ? <><b className="text-lime">{pub.doneIds.length}</b> de {Math.max(here, pub.doneIds.length)} {pub.doneIds.length === 1 ? 'terminou' : 'terminaram'}</> : 'Dedos no teclado…'}
        </p>
      </div>
      <motion.div key={pub.letter ?? 'reel'} initial={pub.letter ? { scale: 1.35, rotate: 8 } : { scale: 0 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 380, damping: 13 }}
        className={pub.letter ? '' : 'opacity-90'} aria-label={pub.letter ? `Letra ${pub.letter}` : 'Sorteando a letra'}>
        <LetterTile letter={pub.letter ?? reel} size={27} notch={0.75} />
      </motion.div>
    </div>
  );
}

// ─── The answers ─────────────────────────────────────────────────────────────

function Answers() {
  const { pub, players } = useStop();
  const done = useRoomStore((s) => s.phaseResults !== null);
  const accusing = pub.subPhase === 'accusing', cards = pub.cards ?? [], n = cards.length;
  const shown = useStage(pub.round, [ANSWERS_AT], pub.subPhase !== 'review' || pub.doneIds.length > 0) > 0;
  const columns = done ? (n > 14 ? 3 : n > 5 ? 2 : 1) : n > 12 ? 4 : n > 6 ? 3 : n > 1 ? 2 : 1;
  // Few answers get big cards; at the end the scoreboard takes its share of the stage
  const look = done ? (columns > 1 ? 'dense' : 'roomy') : n > 12 ? 'dense' : n > 6 ? 'roomy' : 'big';
  const by = players.find((p) => p.id === pub.trial?.byId);
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex h-[6rem] shrink-0 items-center gap-5">
        {accusing && by ? (
          <motion.div initial={{ x: '-4rem', opacity: 0 }} animate={{ x: 0, opacity: 1 }} className="flex min-w-0 items-center gap-4">
            <Avatar avatarId={by.avatarId} size={5} />
            <div className="min-w-0"><h2 className="truncate font-display text-5xl leading-none text-ember">{by.name} gritou TROLLOU!</h2><p className="mt-1 text-[1.8rem] leading-tight">Conversem: quem trollou? As escolhas aparecem aqui.</p></div>
            <span className="ml-6 flex shrink-0 gap-3"><LetterTile letter={pub.letter ?? ''} size={4.4} /><ThemeTile theme={pub.theme} size={4.4} /></span>
          </motion.div>
        ) : (
          <>
            <LetterTile letter={pub.letter ?? ''} size={4.4} />
            <ThemeTile theme={pub.theme} size={4.4} />
            <h2 className="min-w-0 truncate font-display text-5xl leading-none">{stopTheme(pub.theme).name}</h2>
            {pub.subPhase === 'review' && shown && n > 0 && <p className="ml-auto whitespace-nowrap text-[1.8rem] text-lilac">Alguém inventou? <b className="text-ember">TROLLOU</b> no celular</p>}
          </>
        )}
      </div>
      <div className="relative min-h-0 flex-1">
        {shown && (n ? (
          <ul className={`grid h-full gap-x-1 ${done ? 'content-start' : n > 1 ? 'content-center' : 'mx-auto w-[70rem] content-center'}`} style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${Math.ceil(n / columns)}, minmax(0, ${done ? 6.6 : 10.5}rem))` }} aria-label="Respostas">
            {cards.map((c, i) => <Card key={c.id} card={c} order={done ? 0 : i} look={look} oneLine={done} names={!(done && columns > 2)} picked={accusing && !!pub.trial?.picked.includes(c.id)} dim={accusing && !!pub.trial?.picked.length && !pub.trial.picked.includes(c.id)} />)}
          </ul>
        ) : <div className="flex h-full flex-col items-center justify-center gap-4"><h2 className="font-display text-7xl text-beer">Deu branco em todo mundo</h2></div>)}
        <AnimatePresence>
          {!shown && (
            <motion.div exit={{ scale: 1.6, opacity: 0 }} transition={{ duration: 0.18 }} className="absolute inset-0 flex items-center justify-center">
              <motion.span initial={{ scale: 3, rotate: -14, opacity: 0 }} animate={{ scale: 1, rotate: -5, opacity: 1 }} transition={{ type: 'spring', stiffness: 420, damping: 18 }} className="extrude font-display text-[19rem] leading-none text-ember" style={{ ['--side' as string]: '#A3301C' }}>STOP!</motion.span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      {/* Kept clear of what Caneco says, on the right */}
      <div className="flex h-[5rem] max-w-[79rem] shrink-0 flex-col justify-end text-[1.7rem] leading-snug">
        {shown && pub.blankIds.length > 0 && (
          <>
            {n > 0 && <p className="truncate text-lilac">Deu branco: <b className="text-foam">{namesOf(pub.blankIds, players, 3)}</b></p>}
            {pub.ideas.length > 0 && <p className="truncate text-lilac">Dava para ser <b className="text-foam">{pub.ideas.join(', ')}</b></p>}
          </>
        )}
      </div>
    </div>
  );
}

const POINTS = { 10: 'px-beer', 5: '', 0: '' } as const;

const SIZES = {
  big: { face: 6, text: 'text-6xl', long: 'text-[2.8rem]', points: 'text-5xl', most: 20 },
  roomy: { face: 4, text: 'text-5xl', long: 'text-[2.1rem]', points: 'text-4xl', most: 22 },
  dense: { face: 3, text: 'text-[2.4rem]', long: 'text-[1.6rem]', points: 'text-3xl', most: 15 },
} as const;

function Card({ card, order, look, oneLine, names, picked, dim }: { card: StopCard; order: number; look: keyof typeof SIZES; oneLine: boolean; names: boolean; picked: boolean; dim: boolean }) {
  const { players } = useStop();
  const size = SIZES[look], who = namesOf(card.ids, players), faces = card.ids.slice(0, 3).map((id) => players.find((p) => p.id === id)).filter((p): p is Player => !!p);
  return (
    <motion.li layout="position" initial={{ scale: 0 }} animate={{ scale: 1, opacity: dim ? 0.45 : 1 }} transition={{ delay: Math.min(1.2, order * 0.09), type: 'spring', stiffness: 380, damping: 22 }}
      className={`px flex min-h-0 min-w-0 items-center gap-2 px-2 text-ink [--n:0.25rem] ${picked ? '[--bg:#FF9A84]' : '[--bg:#FFF4DC]'}`} data-testid={`card-${card.text}`} data-picked={picked || undefined} data-guilty={card.guilty ?? undefined}>
      <span className="flex shrink-0 -space-x-4">{faces.map((p) => <Avatar key={p.id} avatarId={p.avatarId} size={size.face} />)}</span>
      <span className="min-w-0 flex-1 leading-none">
        <span className={`font-display ${card.guilty ? 'line-through decoration-ember decoration-[0.3rem]' : ''} ${card.text.length > (names ? size.most : 12) ? size.long : size.text} ${oneLine ? 'block truncate leading-[1.05]' : 'line-clamp-2 leading-[0.95]'}`}>{card.text}</span>
        {names && <span className="mt-1 block truncate text-[1.5rem] font-semibold leading-tight text-ink/75">{look !== 'dense' && card.also.length ? `${who} (também “${card.also.slice(0, 2).join('”, “')}”)` : who}</span>}
      </span>
      {card.guilty ? <span className="px shrink-0 -rotate-6 whitespace-nowrap px-1.5 py-1 font-display text-2xl leading-none [--bg:#FF6A4D] [--n:0.125rem]">Trollou</span>
        : <span className={`px shrink-0 px-2 py-1 font-display leading-none [--n:0.125rem] ${size.points} ${POINTS[card.points as 0 | 5 | 10] || '[--bg:#C9B3EE]'}`} data-testid="points">+{card.points}</span>}
    </motion.li>
  );
}

// ─── The judgement ───────────────────────────────────────────────────────────

function Judge({ card }: { card: StopCard }) {
  const { pub, players } = useStop();
  const trial = pub.trial!, { result } = trial, voted = result ? result.yes + result.no : trial.votedIds.length;
  const total = result ? voted : Math.max(pub.present, voted), box = Math.min(3.4, 74 / total - 0.8);
  return (
    // Narrower than the stage: what Caneco says goes on the right
    <div className="flex w-[98rem] flex-1 flex-col items-center justify-between gap-3">
      <p className="text-3xl text-lilac">{stopTheme(pub.theme).name} com <b className="font-display text-4xl font-normal text-foam">{pub.letter}</b>{trial.picked.length > 1 ? `, acusação ${trial.at + 1} de ${trial.picked.length}` : ''}</p>
      <motion.div initial={{ scale: 0.6, rotate: -3 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 280, damping: 15 }} className="px px-foam relative flex max-w-[84rem] flex-col items-center gap-3 px-14 py-6 text-center [--n:0.5rem]">
        <h2 className={`font-display leading-[0.95] ${card.text.length > 26 ? 'text-6xl' : card.text.length > 14 ? 'text-[5.5rem]' : 'text-[8rem]'}`} data-testid="judged">{card.text}</h2>
        <div className="flex items-center gap-3">
          <span className="flex -space-x-4">{card.ids.slice(0, 5).map((id) => { const p = players.find((x) => x.id === id); return p && <Avatar key={id} avatarId={p.avatarId} size={4.4} />; })}</span>
          <span className="text-3xl font-semibold">{namesOf(card.ids, players, 3)}</span>
        </div>
        {result && (
          <motion.span initial={{ scale: 3, opacity: 0 }} animate={{ scale: 1, opacity: 1, rotate: -8 }} transition={{ type: 'spring', stiffness: 420, damping: 17 }} data-testid="stamp"
            className={`px absolute -bottom-14 -right-12 whitespace-nowrap px-6 py-2 font-display text-6xl leading-none text-ink [--n:0.4rem] ${card.guilty ? '[--bg:#FF6A4D]' : '[--bg:#8BE06A]'}`}>{card.guilty ? 'TROLLOU!' : 'Não trollou!'}</motion.span>
        )}
      </motion.div>
      <div className="flex flex-col items-center gap-3 pb-2">
        <h3 className="font-display text-6xl leading-none">{result ? (card.guilty ? 'A mesa condenou: zero pontos' : 'A mesa absolveu: os pontos ficam') : 'É trollagem?'}</h3>
        <div className="flex justify-center" role="img" aria-label={result ? `${result.yes} de ${total} acharam que trollou` : `${voted} de ${total} votaram`}>
          {Array.from({ length: total }, (_, i) => (
            <span key={i} className="px flex items-center justify-center text-ink [--n:0.1875rem]" style={{ width: `${box}rem`, height: '3rem', ['--bg' as string]: i >= voted ? '#271246' : !result ? '#C9B3EE' : i < result.yes ? '#FF6A4D' : '#8BE06A' }} />
          ))}
        </div>
        <p className="text-[1.8rem] leading-none text-lilac">{result ? `${result.yes} de ${total} ${result.yes === 1 ? 'achou' : 'acharam'} que sim` : `Votem no celular. ${trial.need} ${trial.need === 1 ? 'voto condena' : 'votos condenam'}`}</p>
      </div>
    </div>
  );
}
