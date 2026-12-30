import { useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { Player } from '@tv-party-games/shared';
import { useChope } from './context.tsx';
import { feedLine } from './feed.ts';
import { useRemaining } from '../../hooks/useRemaining.ts';
import { GameFrame } from '../../tv/components/GameFrame.tsx';
import { DoneBadge } from '../../tv/components/PlayersBar.tsx';
import { TeamsDrawn } from '../../tv/components/Teams.tsx';
import { Avatar } from '../../shared/components/Avatar.tsx';
import { Icon, Snack } from '../../shared/pixel/art.tsx';
import { Customer } from '../../shared/pixel/menu.tsx';
import { Prop } from '../../shared/pixel/saideira.tsx';
import { TEAMS } from '../../theme/teams.ts';
import type { TeamScores } from '../../theme/teams.ts';
import { TWISTS } from '../../types/sai-um-chope.ts';
import type { ChopePublicState, PublicBar, PublicOrder } from '../../types/sai-um-chope.ts';

export const barsAsTeams = (bars: PublicBar[]): TeamScores => bars.map((b) => ({ ids: b.ids, score: b.score })) as TeamScores;

export default function ChopeTV() {
  const { pub, room } = useChope();
  const players = room?.players ?? [];
  const rivals = pub.mode === 'rivais';
  const ready = pub.bars.flatMap((b) => b.toast?.readyIds ?? []);
  const holding = pub.bars.flatMap((b) => b.orders.map((o) => o.holderId));
  const record = room?.records?.['sai-um-chope'];
  return (
    <GameFrame
      ownBoard
      progress={pub.subPhase === 'times' ? 'Times sorteados' : rivals ? `Turno ${pub.turno} de ${pub.totalTurnos}` : `Turno ${pub.turno}${record ? `, recorde da noite: ${record}` : ''}`}
      timer={pub.subPhase === 'valendo' ? { leftMs: pub.timeLeftMs, totalMs: pub.totalTimeMs } : null}
      badge={(p) => (ready.includes(p.id) ? <DoneBadge />
        : rivals ? <Snack index={TEAMS[pub.bars[0]!.ids.includes(p.id) ? 0 : 1].snack} size={1.9} />
        : holding.includes(p.id) ? <span className="text-beer"><Icon name="bell" size={1.7} label="Tem pedido" /></span> : null)}
    >
      {pub.subPhase === 'times' ? <TeamsDrawn teams={barsAsTeams(pub.bars)} players={players} />
        : pub.subPhase === 'turno' ? <NextShift pub={pub} />
        : pub.subPhase === 'fim' ? <Closing pub={pub} />
        : (
          <div className="flex min-h-0 flex-1 gap-6">
            {pub.bars.map((b, k) => <BarView key={k} bar={b} index={k as 0 | 1} pub={pub} players={players} />)}
          </div>
        )}
    </GameFrame>
  );
}

function NextShift({ pub }: { pub: ChopePublicState }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-7 text-center">
      <motion.h2 key={pub.turno} initial={{ scale: 1.8 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 380, damping: 16 }} className="extrude font-display text-[9.5rem] leading-none text-beer" data-testid="turno">Turno {pub.turno}</motion.h2>
      {pub.twists.length === 0 ? (
        <p className="max-w-[88rem] text-[2.6rem] font-semibold leading-snug">Seu celular mostra um pedido. O botão dele está no celular de <b className="text-beer">outra pessoa</b>: grite!</p>
      ) : (
        <ul className="flex justify-center gap-6">
          {pub.twists.map((t, i) => (
            <motion.li key={t} initial={{ y: '14rem', opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.35 + i * 0.25, type: 'spring', stiffness: 240, damping: 17 }} className="px px-foam w-[48rem] px-8 py-6 [--n:0.5rem]" data-testid={`imprevisto-${t}`}>
              <h3 className="font-display text-6xl leading-none text-[#C93F27]">{TWISTS[t].title}</h3>
              <p className="mt-3 text-3xl leading-snug">{TWISTS[t].how}</p>
            </motion.li>
          ))}
        </ul>
      )}
      <p className="text-3xl text-lilac">Botões novos! Dê uma olhada nos seus.</p>
    </div>
  );
}

function Hearts({ bar }: { bar: PublicBar }) {
  const size = bar.maxPatience > 11 ? 1.9 : 2.5;
  return (
    <span className="flex gap-1" role="img" aria-label={`Paciência: ${bar.patience} de ${bar.maxPatience}`} data-testid="paciencia" data-left={bar.patience}>
      {Array.from({ length: bar.maxPatience }, (_, i) => (
        <motion.span key={i} animate={{ scale: i < bar.patience ? 1 : 0.7 }} className={i < bar.patience ? (bar.patience <= 2 ? 'text-brasa [animation:blink_0.6s_steps(2)_infinite]' : 'text-brasa') : 'text-lilac/25'}><Icon name="heart" size={size} /></motion.span>
      ))}
    </span>
  );
}

function BarView({ bar, index, pub, players }: { bar: PublicBar; index: 0 | 1; pub: ChopePublicState; players: Player[] }) {
  const rivals = pub.mode === 'rivais';
  const dark = pub.twists.includes('luz');
  const news = pub.feed.filter((f) => f.bar === index).slice(-1);
  const places = placesIn(bar.ids.length), rows = places > (rivals ? 4 : 6) ? 2 : 1, columns = Math.ceil(places / rows);
  const seat = useSeats(bar.orders);
  return (
    <section aria-label={rivals ? TEAMS[index].name : 'O bar'} className="flex min-w-0 flex-1 flex-col gap-3">
      <div className="flex h-[4.6rem] shrink-0 items-center gap-5">
        {rivals ? (
          <span className="px flex items-center gap-3 px-4 py-1.5 text-ink [--n:0.3rem]" style={{ ['--bg' as string]: TEAMS[index].color }}><Snack index={TEAMS[index].snack} size={2.8} /><span className="font-display text-4xl leading-none">{TEAMS[index].short}</span></span>
        ) : <span className="text-3xl font-semibold text-lilac">Paciência</span>}
        {!rivals && <Hearts bar={bar} />}
        <span className="flex-1" />
        <motion.span key={bar.score} initial={{ scale: 1.35 }} animate={{ scale: 1 }} className="font-display text-[4.6rem] leading-none text-beer" data-testid={`placar-${index}`}>{bar.score}</motion.span>
      </div>
      {rivals && <div className="-mt-1 flex h-[2.6rem] shrink-0 items-center"><Hearts bar={bar} /></div>}

      <div className={`px relative min-h-0 flex-1 overflow-hidden [--n:0.375rem] ${dark ? 'px-night' : ''}`} {...(dark ? {} : { style: { ['--bg' as string]: '#5B2E8C' } })}>
        {bar.closedMs > 0 ? <Shut leftMs={bar.closedMs} /> : bar.toast ? <Party bar={bar} /> : (
          <div className="absolute inset-0 flex flex-col" aria-label="Clientes">
            {rows === 1 && <Shelf narrow={rivals} dark={dark} />}
            {Array.from({ length: rows }, (_, r) => (
              <ul key={r} className="relative grid min-h-0 flex-1 items-end px-3" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
                <li aria-hidden className="absolute inset-x-0 bottom-0 h-[3rem] border-t-[0.5rem] border-[#E8A05C] bg-[#8A4B22] shadow-[0_-0.25rem_0_#1C0C33]" />
                {Array.from({ length: columns }, (_, c) => {
                  const order = bar.orders.find((o) => seat(o.id) === r * columns + c);
                  return (
                    <li key={c} className="relative flex justify-center pb-[0.75rem]">
                      <AnimatePresence initial={false}>
                        {order && <Waiting key={order.id} order={order} holder={players.find((p) => p.id === order.holderId)} size={rows === 1 ? (rivals ? 9 : 13) : rivals ? 6.4 : 7.4} />}
                      </AnimatePresence>
                    </li>
                  );
                })}
              </ul>
            ))}
          </div>
        )}
      </div>

      {/* Kept clear of Caneco, on the right */}
      <div className={`flex h-[3.4rem] shrink-0 items-center overflow-hidden ${rivals ? 'max-w-[45rem]' : 'max-w-[77rem]'}`} aria-label="O que aconteceu">
        {news.map((f) => {
          const { text, good } = feedLine(f, (id) => players.find((p) => p.id === id)?.name ?? '');
          return <motion.p key={f.n} initial={{ x: '3rem', opacity: 0 }} animate={{ x: 0, opacity: 1 }} className={`min-w-0 truncate text-[1.9rem] font-semibold ${good ? 'text-lima' : 'text-[#FF8A6B]'}`}>{text}</motion.p>;
        })}
      </div>
    </section>
  );
}

/** Same rule as the server: how many customers may wait at once. */
const placesIn = (people: number) => (people <= 6 ? people : 6 + Math.floor((people - 6) / 3));

/** Customers keep their place at the counter while others come and go. */
function useSeats(orders: PublicOrder[]): (id: number) => number {
  const taken = useRef(new Map<number, number>());
  const seats = taken.current;
  for (const id of [...seats.keys()]) if (!orders.some((o) => o.id === id)) seats.delete(id);
  for (const { id } of orders) {
    if (seats.has(id)) continue;
    let place = 0;
    while ([...seats.values()].includes(place)) place++;
    seats.set(id, place);
  }
  return (id) => seats.get(id)!;
}

function Shelf({ narrow, dark }: { narrow: boolean; dark: boolean }) {
  return (
    <div aria-hidden className={`relative flex h-[8.4rem] shrink-0 items-end justify-around px-4 pb-[0.9rem] ${dark ? 'opacity-25' : 'opacity-60'}`}>
      {Array.from({ length: narrow ? 9 : 18 }, (_, i) => <Prop key={i} name={i % 5 === 3 ? 'copo' : 'garrafa'} size={i % 5 === 3 ? 3.8 : 5.4} />)}
      <span className="absolute inset-x-0 bottom-0 h-[0.9rem] bg-[#8A4B22]" />
    </div>
  );
}

/** Whoever sees the TV knows who to listen to, never what they are shouting. */
function Waiting({ order, holder, size }: { order: PublicOrder; holder: Player | undefined; size: number }) {
  const left = useRemaining(order.leftMs) / order.ttl;
  const mad = left < 0.35, small = size < 9;
  return (
    <motion.div initial={{ y: '6rem', opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: '-3rem', opacity: 0, position: 'absolute', transition: { duration: 0.2 } }} transition={{ type: 'spring', stiffness: 320, damping: 22 }}
      className="flex w-[94%] max-w-[18rem] flex-col items-center" data-testid="cliente">
      <span className="px px-foam mb-1.5 flex max-w-full items-center gap-1.5 px-2 py-1 [--n:0.2rem]">
        {holder && <Avatar avatarId={holder.avatarId} size={small ? 2.2 : 3} />}
        <span className={`truncate font-bold leading-tight ${small ? 'text-xl' : 'text-[1.7rem]'}`}>{holder?.name}</span>
      </span>
      <span className="flex" style={mad ? { animation: 'shake 0.2s steps(2) infinite' } : undefined}><Customer face={order.face} mad={mad} size={size} /></span>
      <span className="relative -mt-1 block h-[1.3rem] w-[92%] border-[0.25rem] border-ink bg-ink">
        <span className="block h-full transition-[width] duration-100 ease-linear" style={{ width: `${Math.max(0, left) * 100}%`, background: mad ? '#FF6A4D' : left < 0.65 ? '#FFB51F' : '#8BE06A' }} />
      </span>
    </motion.div>
  );
}

function Party({ bar }: { bar: PublicBar }) {
  const left = useRemaining(bar.toast!.leftMs);
  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 px-6 text-center" data-testid="excursao">
      <div className="flex items-end" style={{ animation: 'hop 0.4s steps(3) infinite' }}>{[0, 3, 1, 5, 2, 4].map((f) => <span key={f} className="-mx-1"><Customer face={f} mad={false} size={7.5} /></span>)}</div>
      <h2 className="font-display text-7xl leading-none text-beer">Chegou a excursão!</h2>
      <p className="text-3xl font-semibold">Todos juntos, no três: <b className="text-lima">Brinde!</b></p>
      <span className="block h-[1.5rem] w-[70%] border-[0.3rem] border-ink bg-ink"><span className="block h-full bg-beer transition-[width] duration-100 ease-linear" style={{ width: `${(left / bar.toast!.totalMs) * 100}%` }} /></span>
    </div>
  );
}

function Shut({ leftMs }: { leftMs: number }) {
  const left = Math.ceil(useRemaining(leftMs) / 1000);
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
      <Icon name="door" size={8} className="text-brasa" />
      <h2 className="font-display text-7xl leading-none text-brasa">Fechado!</h2>
      <p className="text-3xl font-semibold">Acabou a paciência. Abre em {left}…</p>
    </div>
  );
}

function Closing({ pub }: { pub: ChopePublicState }) {
  const [a, b] = pub.bars;
  const title = pub.mode === 'rivais' ? (a!.score === b!.score ? 'Empatou no balcão!' : `${TEAMS[a!.score > b!.score ? 0 : 1].name} serviu mais!`) : pub.closed ? 'O bar fechou!' : 'Fim do expediente!';
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-6 text-center">
      <motion.div initial={{ y: '-20rem' }} animate={{ y: 0 }} transition={{ type: 'spring', stiffness: 180, damping: 14 }}>{pub.closed ? <Prop name="garcom" size={14} /> : <Icon name="cup" size={13} className="text-beer" />}</motion.div>
      <h2 className="extrude font-display text-[8rem] leading-none text-beer">{title}</h2>
      <p className="text-[2.6rem] font-semibold">{pub.mode === 'rivais' ? `${TEAMS[0].short} ${a!.score} × ${b!.score} ${TEAMS[1].short}` : `${a!.served} cliente${a!.served === 1 ? '' : 's'} servido${a!.served === 1 ? '' : 's'}, até o turno ${pub.turno}`}</p>
    </div>
  );
}
