import { useEffect, useRef, useState } from 'react';
import type { FormEvent, KeyboardEvent, PointerEvent, ReactNode } from 'react';
import { useHotOrCold } from './context.tsx';
import { getSocket } from '../../socket.ts';
import { useRoomStore, selectMe } from '../../stores/room.store.ts';
import { useRemaining } from '../../hooks/useRemaining.ts';
import { useShort } from '../../hooks/useShort.ts';
import { Avatar } from '../../shared/components/Avatar.tsx';
import { BeerTimer } from '../../shared/components/BeerTimer.tsx';
import { Button } from '../../shared/components/Button.tsx';
import { Thermo } from '../../shared/components/Thermo.tsx';
import { Icon, Snack } from '../../shared/pixel/art.tsx';
import { Notice } from '../../mobile/components/Phone.tsx';
import { TEAMS } from '../../theme/teams.ts';
import { buzz, sfx } from '../../audio/sound.ts';

const act = (type: string, data: unknown = {}, done?: () => void) => getSocket().emit('game:action', { type, data }, () => done?.());
/** Whatever is on the screen when the time ends still counts: it leaves a moment before. */
const LAST_CALL_MS = 350;

export default function HotOrColdMobile() {
  const { pub, priv, room, myPlayerId } = useHotOrCold();
  const results = useRoomStore((s) => s.phaseResults);
  const me = myPlayerId ?? '';
  const players = room?.players ?? [];
  const gives = pub.giverId === me;
  const team = pub.teams ? (pub.teams[1].ids.includes(me) ? 1 : 0) : null;
  const called = pub.subPhase === 'clue' && gives;
  useEffect(() => { if (called) { sfx.turn(); buzz([60, 40, 60]); } }, [called]);

  if (pub.subPhase === 'teams' && pub.teams && team !== null) {
    const mates = players.filter((p) => p.id !== me && pub.teams![team].ids.includes(p.id)).map((p) => p.name);
    return (
      <Notice icon={<Snack index={TEAMS[team].snack} size={9} />} title={<span style={{ color: TEAMS[team].color }}>{TEAMS[team].name}</span>}>
        Você joga com <b>{mates.join(', ')}</b>
      </Notice>
    );
  }

  if (pub.subPhase === 'reveal') {
    if (pub.skipped) return <Notice anim="sleepy" title="Ficou sem dica">Ninguém pontua nesta.</Notice>;
    if (!results) return <Notice anim="surprise" title="Olho na TV!" tone="beer">{gives ? 'Será que entenderam você?' : 'Será que você chegou perto?'}</Notice>;
    const mine = pub.guesses?.find((g) => g.id === me);
    const points = gives ? pub.giverPoints : (mine?.points ?? 0);
    const away = mine && pub.target !== null ? Math.abs(mine.value - pub.target) : null;
    return (
      <Notice anim={points >= 200 ? 'woohoo' : points ? 'thumbs_up' : 'oops'} tone={points ? 'lime' : 'foam'} title={gives && pub.teams ? 'Foi a sua dica' : points ? `+${points}` : 'Passou longe'}>
        {gives ? (pub.teams ? <>Cada time ganhou a média dos seus palpites.</> : <>Foi a média da mesa com a sua dica.</>)
          : away === null ? 'Você não palpitou.' : away === 0 ? 'Em cima do ponto!' : <>Você ficou a <b className="text-beer">{away} {away === 1 ? 'grau' : 'graus'}</b> do ponto.</>}
        {pub.teams && <span className="mt-1 block">Chope <b className="text-beer">{pub.teams[0].score}</b> × <b className="text-beer">{pub.teams[1].score}</b> Petisco</span>}
      </Notice>
    );
  }

  const timer = <div className="flex px-1"><BeerTimer leftMs={pub.timeLeftMs} totalMs={pub.totalTimeMs} compact /></div>;
  if (pub.subPhase === 'clue') {
    if (gives && priv?.target != null) return <Write timer={timer} target={priv.target} />;
    const face = players.find((p) => p.id === pub.giverId)?.avatarId;
    return <Notice icon={face && <Avatar avatarId={face} size={8} />} title={`${pub.giverName} dá a dica`}>Entre <b className="text-cyan">{pub.cold}</b> e <b className="text-[#FF8A6B]">{pub.hot}</b>. Vá pensando.</Notice>;
  }
  if (gives) {
    return (
      <div className="flex min-h-0 flex-1 flex-col px-4 pt-2">
        {timer}
        <div className="flex flex-1 flex-col items-center justify-center gap-6 text-center landscape:gap-3">
          <h1 className="font-display text-4xl leading-none text-beer">Cara de paisagem!</h1>
          <p className="max-w-xs text-lg leading-snug">Não entregue nada. <b>{pub.doneIds.length} de {pub.guessers}</b> já cravaram.</p>
          <div className="w-full max-w-xl landscape:max-w-3xl"><Thermo cold={pub.cold} hot={pub.hot} height={2.5}><Pin value={priv?.target ?? 50} /></Thermo></div>
        </div>
      </div>
    );
  }
  return <Guess key={pub.turn} timer={timer} />;
}

function Pin({ value }: { value: number }) {
  return <span className="absolute -bottom-2 -top-4 w-3 -translate-x-1/2 border-[0.2rem] border-ink bg-foam" style={{ left: `${value}%` }} data-testid="point" data-value={value} />;
}

function Write({ timer, target }: { timer: ReactNode; target: number }) {
  const { pub, priv } = useHotOrCold();
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const short = useShort();
  const numbers = /[\d%]/.test(text);
  const ready = text.trim() !== '' && !numbers;
  const left = useRemaining(pub.timeLeftMs);

  function send() { if (ready && !sending) { setSending(true); sfx.sent(); buzz(30); act('clue', { text }, () => setSending(false)); } }
  useEffect(() => { if (left < LAST_CALL_MS) send(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [left < LAST_CALL_MS]);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2 px-3 pb-3 pt-2">
      {timer}
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-7 landscape:gap-3">
        {!short && <h1 className="text-center font-display text-3xl leading-none text-beer landscape:text-2xl">O que fica bem neste ponto?</h1>}
        <div className="w-full max-w-xl px-1 landscape:max-w-3xl"><Thermo cold={pub.cold} hot={pub.hot} height={short ? 1.75 : 3}><Pin value={target} /></Thermo></div>
        {priv?.canSwap && !short && (
          <button type="button" onClick={() => { sfx.tap(); act('swap'); }} className="px press flex items-center gap-2 px-4 py-2 text-base font-semibold text-lilac"><Icon name="swap" />Trocar termômetro (1 vez)</button>
        )}
      </div>
      {(numbers || !short) && <p className={`min-h-6 text-center text-base ${numbers ? 'font-semibold text-ember' : 'text-lilac landscape:hidden'}`} role="status">{numbers ? 'Sem números: eles entregam o ponto' : 'Só essa dica aparece na TV. O ponto, não.'}</p>}
      <form onSubmit={(e: FormEvent) => { e.preventDefault(); send(); }} className="flex items-stretch gap-1">
        <input value={text} onChange={(e) => setText(e.target.value)} maxLength={40} placeholder="Sua dica" aria-label="Sua dica" autoComplete="off" enterKeyHint="send" className="field m-1 min-w-0 px-4 text-xl" />
        <Button type="submit" size="lg" sound="none" disabled={!ready || sending}>Enviar</Button>
      </form>
    </div>
  );
}

function Guess({ timer }: { timer: ReactNode }) {
  const { pub, priv } = useHotOrCold();
  const face = useRoomStore(selectMe)?.avatarId;
  const [value, setValue] = useState(priv?.myGuess ?? 50);
  const [moved, setMoved] = useState(priv?.myGuess != null);
  const [done, setDone] = useState(priv?.done ?? false);
  const track = useRef<HTMLDivElement>(null);
  const finger = useRef<number | null>(null);
  const latest = useRef(value);
  const left = useRemaining(pub.timeLeftMs);

  function put(v: number) {
    const next = Math.max(0, Math.min(100, Math.round(v)));
    if (Math.floor(next / 5) !== Math.floor(latest.current / 5)) sfx.move();
    latest.current = next;
    setValue(next); setMoved(true);
  }
  const send = (lock: boolean) => { setDone(lock); act('guess', { value: latest.current, done: lock }); };
  /** The touch area is wider than the glass, so the ends are easy to reach. */
  const within = (e: PointerEvent) => {
    const r = track.current!.getBoundingClientRect(), pad = parseFloat(getComputedStyle(track.current!).paddingLeft);
    return ((e.clientX - r.left - pad) / (r.width - pad * 2)) * 100;
  };
  const nudge = (by: number) => { put(latest.current + by); send(false); };
  // Still dragging when the time ends
  useEffect(() => { if (left < LAST_CALL_MS && moved && !done) act('guess', { value: latest.current, done: false }); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [left < LAST_CALL_MS]);

  function onKey(e: KeyboardEvent) {
    const by = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -10, PageUp: 10 }[e.key];
    if (by && !done) { e.preventDefault(); nudge(by); }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2 px-3 pb-3 pt-2">
      {timer}
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-2 landscape:gap-0">
        <p className="text-center text-base text-lilac landscape:hidden">Para {pub.giverName}, onde fica</p>
        <h1 className={`px px-foam max-w-full px-4 py-3 text-center font-display leading-none landscape:py-1.5 ${(pub.clue ?? '').length > 22 ? 'text-2xl' : 'text-3xl'}`} data-testid="clue">“{pub.clue}”</h1>
        <div className="mt-20 w-full max-w-xl px-5 landscape:mt-[4.25rem] landscape:max-w-3xl" role="slider" aria-label="Seu palpite" aria-valuemin={0} aria-valuemax={100} aria-valuenow={value} tabIndex={0} onKeyDown={onKey}>
          <Thermo cold={pub.cold} hot={pub.hot} height={3.75}>
            <div ref={track} data-testid="ruler" className="absolute -bottom-6 -left-5 -right-5 -top-20 touch-none select-none [padding:0_1.25rem]"
              onPointerDown={(e) => { if (done || finger.current !== null) return; e.currentTarget.setPointerCapture(e.pointerId); finger.current = e.pointerId; put(within(e)); }}
              onPointerMove={(e) => { if (finger.current === e.pointerId) put(within(e)); }}
              onPointerUp={(e) => { if (finger.current === e.pointerId) { finger.current = null; send(false); } }}
              onPointerCancel={(e) => { if (finger.current === e.pointerId) { finger.current = null; send(false); } }} />
            <span className="pointer-events-none absolute -bottom-2 -top-3 w-3 -translate-x-1/2 border-[0.2rem] border-ink bg-foam" style={{ left: `${value}%` }}>
              <span className={`absolute bottom-full left-1/2 -translate-x-1/2 ${moved ? '' : 'animate-bounce'}`}>{face && <Avatar avatarId={face} size={3.5} />}</span>
            </span>
          </Thermo>
        </div>
      </div>
      <p className="min-h-6 text-center text-base text-lilac landscape:hidden" role="status">{done ? `Cravado! ${pub.doneIds.length} de ${pub.guessers} já cravaram` : moved ? 'Acertou a posição? É só cravar.' : 'Arraste seu personagem'}</p>
      {done ? <Button size="lg" variant="quiet" sound="back" onClick={() => send(false)}>Mudar de ideia</Button> : (
        <div className="flex items-stretch gap-1">
          <Button variant="quiet" size="lg" className="!px-3" aria-label="Um pouco mais frio" onClick={() => nudge(-1)}><Icon name="back" size={1.4} /></Button>
          <Button size="lg" sound="none" disabled={!moved} className="min-w-0 flex-1" onClick={() => { sfx.stamp(); buzz(40); send(true); }}>Cravar</Button>
          <Button variant="quiet" size="lg" className="!px-3" aria-label="Um pouco mais quente" onClick={() => nudge(1)}><Icon name="arrow" size={1.4} /></Button>
        </div>
      )}
    </div>
  );
}
