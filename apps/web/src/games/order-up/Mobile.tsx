import { useEffect, useRef } from 'react';
import { MENU_ITEMS } from '@tv-party-games/shared';
import { useOrderUp } from './context.tsx';
import { getSocket } from '../../socket.ts';
import { useRemaining } from '../../hooks/useRemaining.ts';
import { Icon, Snack } from '../../shared/pixel/art.tsx';
import { MenuPicture } from '../../shared/pixel/menu.tsx';
import { Prop } from '../../shared/pixel/last-call.tsx';
import { Notice } from '../../mobile/components/Phone.tsx';
import { TEAMS } from '../../theme/teams.ts';
import { TWISTS } from '../../types/order-up.ts';
import type { OrderUpPrivateState } from '../../types/order-up.ts';
import { buzz, sfx } from '../../audio/sound.ts';

const act = (type: string, data: unknown = {}) => getSocket().emit('game:action', { type, data }, () => {});

export default function OrderUpMobile() {
  const { pub, priv, room, myPlayerId } = useOrderUp();
  const me = myPlayerId ?? '';
  const k = pub.bars.findIndex((b) => b.ids.includes(me));
  const bar = pub.bars[k];
  const rivals = pub.mode === 'rivals';
  useMyNews(me);

  if (!bar) return null;
  if (pub.subPhase === 'teams') {
    const team = TEAMS[k as 0 | 1], mates = (room?.players ?? []).filter((p) => p.id !== me && bar.ids.includes(p.id)).map((p) => p.name);
    return <Notice icon={<Snack index={team.snack} size={9} />} title={<span style={{ color: team.color }}>{team.name}</span>}>Você trabalha com <b>{mates.join(', ')}</b></Notice>;
  }
  if (pub.subPhase === 'end') {
    const other = pub.bars[1 - k];
    return (
      <Notice anim={rivals ? (bar.score >= other!.score ? 'woohoo' : 'oops') : 'dancing'} tone="beer" title={rivals ? (bar.score > other!.score ? 'Seu bar serviu mais!' : bar.score < other!.score ? 'O outro bar serviu mais' : 'Empatou!') : pub.closed ? 'O bar fechou!' : 'Fim do expediente!'}>
        {rivals ? <>{TEAMS[0].short} <b className="text-beer">{pub.bars[0]!.score}</b> × <b className="text-beer">{pub.bars[1]!.score}</b> {TEAMS[1].short}</> : <>Vocês serviram <b className="text-beer">{bar.served}</b> cliente{bar.served === 1 ? '' : 's'}.</>}
      </Notice>
    );
  }
  if (pub.subPhase === 'shift') {
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-2 px-3 pb-3 pt-3">
        <h1 className="text-center font-display text-4xl leading-none text-beer landscape:text-3xl">{pub.twists.length ? pub.twists.map((t) => TWISTS[t].title).join(' ') : `Turno ${pub.shift}`}</h1>
        <p className="text-center text-base font-semibold leading-snug landscape:hidden">{pub.twists.length ? pub.twists.map((t) => TWISTS[t].how).join(' ') : 'Grite seu pedido e sirva os dos outros.'}</p>
        <p className="text-center text-base text-lilac">Você serve isto aqui:</p>
        <Buttons priv={priv} names={!pub.twists.includes('blackout')} disabled />
      </div>
    );
  }
  if (bar.closedMs > 0) return <Notice icon={<span className="text-ember"><Icon name="door" size={7} /></span>} tone="ember" title="Fechado!">Acabou a paciência. O bar já abre de novo, com todo mundo calmo.</Notice>;
  if (bar.toast) return <Cheers ready={bar.toast.readyIds.includes(me)} count={bar.toast.readyIds.length} of={bar.ids.filter((id) => room?.players.find((p) => p.id === id)?.connected).length} />;
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2 px-3 pb-3 pt-2 landscape:flex-row">
      <Order priv={priv} />
      <Buttons priv={priv} names={!pub.twists.includes('blackout')} />
    </div>
  );
}

/** Rings, buzzes and grumbles only for what this phone did or has to do. */
function useMyNews(me: string): void {
  const { pub, priv } = useOrderUp();
  const seen = useRef(pub.feed[pub.feed.length - 1]?.n ?? 0);
  const last = pub.feed[pub.feed.length - 1]?.n ?? 0;
  useEffect(() => {
    for (const f of pub.feed) {
      if (f.n <= seen.current) continue;
      if (f.kind === 'served' && f.byId === me) { sfx.ding(f.n); buzz(30); }
      else if (f.kind === 'wrong' && f.byId === me) { sfx.wrong(); buzz(200); }
      else if (f.kind === 'lost' && f.byId === me) { sfx.leave(); buzz([60, 50, 60]); }
      else if (f.kind === 'swap') { sfx.turn(); buzz([40, 30, 40, 30, 40]); }
    }
    seen.current = last;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [last]);
  const order = priv?.order ? `${priv.order.id}/${priv.order.item}` : null;
  useEffect(() => { if (order) { if (priv?.order?.changed) { sfx.turn(); buzz([50, 40, 50]); } else { sfx.clue(); buzz(40); } } /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [order]);
}

function Order({ priv }: { priv: OrderUpPrivateState | null }) {
  const order = priv?.order ?? null;
  const left = useRemaining(order?.leftMs ?? 0) / Math.max(1, order?.ttl ?? 1);
  if (!order) {
    return (
      <div className="px px-night flex h-[9.5rem] shrink-0 flex-col items-center justify-center gap-1 text-center landscape:h-auto landscape:w-[44%]" data-testid="order">
        <p className="font-display text-3xl leading-none text-lilac">Sem pedido agora</p>
        <p className="text-base text-lilac">Escute a mesa e sirva</p>
      </div>
    );
  }
  const item = MENU_ITEMS[order.item]!;
  return (
    <div key={`${order.id}/${order.item}`} className={`px flex h-[9.5rem] shrink-0 flex-col justify-between p-3 landscape:h-auto landscape:w-[44%] ${left < 0.35 ? '[--bg:#FFD0C4]' : 'px-foam'} text-ink`} style={{ animation: 'hop 0.25s steps(3) 1' }} data-testid="order" data-item={order.item}>
      <p className="text-base font-bold leading-none">{order.changed ? <span className="text-[#C93F27]">Mudou de ideia! Grite:</span> : 'Grite:'}</p>
      <div className="flex min-h-0 flex-1 items-center gap-3 landscape:flex-col landscape:justify-center">
        <MenuPicture item={order.item} size={3.6} />
        <h1 className={`min-w-0 font-display leading-[0.95] landscape:text-center ${item.name.length > 20 ? 'text-3xl' : 'text-4xl'}`}>{item.name}!</h1>
      </div>
      <span className="block h-4 shrink-0 border-[0.2rem] border-ink bg-ink" role="timer" aria-label="Paciência do cliente"><span className="block h-full transition-[width] duration-100 ease-linear" style={{ width: `${left * 100}%`, background: left < 0.35 ? '#FF6A4D' : left < 0.65 ? '#FFB51F' : '#8BE06A' }} /></span>
    </div>
  );
}

function Buttons({ priv, names, disabled = false }: { priv: OrderUpPrivateState | null; names: boolean; disabled?: boolean }) {
  const items = priv?.buttons ?? [];
  const frozen = useRemaining(priv?.frozenMs ?? 0) > 0 && !disabled;
  const three = items.length === 3;
  return (
    <div className="relative min-h-0 flex-1">
      <div className={`grid h-full auto-rows-fr gap-1 ${three ? 'grid-cols-1 landscape:grid-cols-3' : 'grid-cols-2'} ${frozen ? 'opacity-40' : ''}`}>
        {items.map((id) => {
          const item = MENU_ITEMS[id]!;
          return (
            // Down, not click: people are in a hurry
            <button key={id} type="button" data-item={id} aria-label={item.name} disabled={disabled || frozen} onPointerDown={() => { if (!disabled && !frozen) { sfx.tap(); act('press', { item: id }); } }}
              onKeyDown={(e) => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) act('press', { item: id }); }}
              className={`px ${disabled ? 'px-night' : 'px-beer press'} flex min-h-0 min-w-0 touch-manipulation select-none items-center justify-center gap-2 overflow-hidden px-2 py-1 ${three ? 'landscape:flex-col' : 'flex-col'}`}>
              <MenuPicture item={id} size={names ? 3 : 4.4} />
              {names && <span className="max-w-full text-center font-display text-2xl leading-[0.95] landscape:text-xl">{item.name}</span>}
            </button>
          );
        })}
      </div>
      {frozen && <p className="pointer-events-none absolute inset-0 flex items-center justify-center"><span className="px px-foam px-5 py-3 font-display text-3xl leading-none" role="status">Calma!</span></p>}
    </div>
  );
}

function Cheers({ ready, count, of }: { ready: boolean; count: number; of: number }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2 px-3 pb-3 pt-3">
      <h1 className="text-center font-display text-4xl leading-none text-beer landscape:text-3xl">Chegou a excursão!</h1>
      <p className="text-center text-lg font-semibold leading-snug">Contem até três e apertem juntos.</p>
      <button type="button" onPointerDown={() => { sfx.clink(); buzz(40); act('toast'); }} onKeyDown={(e) => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) act('toast'); }}
        className={`px press flex min-h-0 flex-1 touch-manipulation select-none flex-col items-center justify-center gap-4 landscape:flex-row ${ready ? 'px-lime' : 'px-beer'}`}>
        <span className="flex"><Prop name="glass" size={6} /><Prop name="mirrored" size={6} /></span>
        <span className="font-display text-7xl leading-none">Brinde!</span>
      </button>
      <p className="text-center text-base text-lilac" role="status">{count} de {of} com o copo no alto</p>
    </div>
  );
}
