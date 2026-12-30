import { useEffect, useRef, useState } from 'react';
import type { PointerEvent } from 'react';
import { getSocket } from '../../socket.ts';
import { MascotSimple } from '../../shared/mascot/Mascot.tsx';
import { Prop } from '../../shared/pixel/last-call.tsx';
import type { PropName } from '../../shared/pixel/last-call.tsx';
import { buzz, sfx } from '../../audio/sound.ts';
import type { Challenge, Kind } from '../../types/last-call.ts';

interface Props<K extends Kind> { c: Extract<Challenge, { kind: K }>; finish: (value: unknown) => void }

/**
 * Runs one task: keeps its own stopwatch, so a slow network costs nobody a beer, and reports once.
 * The server knows the right answer; from here only goes what the finger did.
 */
export function Task({ challenge: c, no, leftMs, totalMs }: { challenge: Challenge; no: number; leftMs: number; totalMs: number }) {
  const began = useRef(performance.now() - Math.max(0, totalMs - leftMs));
  const sent = useRef(false);
  const [over, setOver] = useState(false);

  function finish(value: unknown) {
    if (sent.current) return;
    sent.current = true;
    setOver(true);
    getSocket().emit('game:action', { type: 'done', data: { no, ms: Math.round(performance.now() - began.current), value } }, () => {});
  }
  useEffect(() => {
    // Doing nothing is an answer too, sometimes the right one
    const id = setTimeout(() => finish(c.kind === 'hands_off' || c.kind === 'boss_says' ? false : null), leftMs);
    return () => clearTimeout(id);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className={`relative flex min-h-0 flex-1 touch-none select-none flex-col overflow-hidden [-webkit-touch-callout:none] ${over ? 'pointer-events-none' : ''}`} data-testid="task" data-kind={c.kind} onContextMenu={(e) => e.preventDefault()}>
      {c.kind === 'fill' && <Fill c={c} finish={finish} />}
      {c.kind === 'fly' && <Fly c={c} finish={finish} />}
      {c.kind === 'bottle' && <Bottles c={c} finish={finish} />}
      {c.kind === 'bill' && <Bill c={c} finish={finish} />}
      {c.kind === 'odd_one' && <OddOne c={c} finish={finish} />}
      {c.kind === 'boss_says' && <WhoSays c={c} finish={finish} />}
      {c.kind === 'hands_off' && <HandsOff c={c} finish={finish} />}
      {c.kind === 'sequence' && <InOrder c={c} finish={finish} />}
      {c.kind === 'toast' && <Toast c={c} finish={finish} />}
      {c.kind === 'wipe' && <Wipe c={c} finish={finish} />}
    </div>
  );
}

/** Calls `draw` with the seconds since it started, every frame, until it says stop. */
function useFrames(draw: (s: number) => void): void {
  const fn = useRef(draw);
  fn.current = draw;
  useEffect(() => {
    const from = performance.now();
    let id = requestAnimationFrame(function tick(now) { fn.current(Math.max(0, now - from) / 1000); id = requestAnimationFrame(tick); });
    return () => cancelAnimationFrame(id);
  }, []);
}

function Fill({ c, finish }: Props<'fill'>) {
  const beer = useRef<HTMLDivElement>(null);
  const pour = useRef<HTMLDivElement>(null);
  const level = useRef(0);
  const since = useRef<number | null>(null);
  const [spilled, setSpilled] = useState(false);

  useFrames(() => {
    if (since.current !== null) {
      const now = performance.now();
      level.current = Math.min(100, level.current + ((now - since.current) / 1000) * c.speed);
      since.current = now;
      if (level.current >= 100) { since.current = null; setSpilled(true); finish(100); }
    }
    if (beer.current) beer.current.style.height = `${level.current}%`;
    if (pour.current) pour.current.style.opacity = since.current === null ? '0' : '1';
  });
  function release() {
    if (since.current === null) return;
    level.current = Math.min(100, level.current + ((performance.now() - since.current) / 1000) * c.speed);
    since.current = null;
    if (level.current >= 6) finish(Math.round(level.current * 10) / 10); // a mere touch does not count
  }
  return (
    <div className="flex flex-1 items-end justify-center pb-4" data-line={c.line} data-speed={c.speed}
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); since.current = performance.now(); sfx.pour(); }} onPointerUp={release} onPointerCancel={release}>
      <div className="relative h-[92%] w-[min(62%,15rem)]">
        <div ref={pour} className="absolute -top-8 bottom-4 left-1/2 w-4 -translate-x-1/2 bg-beer opacity-0" />
        <div className="absolute inset-0 border-[0.6rem] border-t-0 border-foam bg-ink/50 shadow-[0_0_0_0.25rem_#1C0C33]">
          <div ref={beer} data-beer className="absolute inset-x-0 bottom-0 bg-beer"><div className="absolute inset-y-0 left-0 w-4 bg-amber" /><div className="absolute inset-y-0 right-3 w-2 bg-white/40" /><div className="absolute inset-x-0 bottom-full h-3 bg-foam" /></div>
          <div className="absolute inset-x-0 bg-lime/40" style={{ bottom: `${c.line - c.tol}%`, height: `${c.tol * 2}%` }} />
          <div className="absolute -left-6 -right-6 h-1 bg-lime" style={{ bottom: `${c.line}%` }}><span className="absolute inset-x-0 bottom-2 text-center font-display text-2xl leading-none text-lime">até aqui</span></div>
        </div>
        {spilled && <p className="absolute inset-x-0 top-1/3 text-center font-display text-4xl text-ember">Derramou!</p>}
      </div>
    </div>
  );
}

function Fly({ c, finish }: Props<'fly'>) {
  const [hop, setHop] = useState(0);
  const [hits, setHits] = useState(0);
  useEffect(() => { const id = setTimeout(() => setHop((n) => n + 1), c.hopMs); return () => clearTimeout(id); }, [hop, c.hopMs]);
  const [x, y] = c.path[hop % c.path.length]!;
  function swat() {
    sfx.stamp(); buzz(30);
    setHits(hits + 1); setHop((n) => n + 1);
    if (hits + 1 >= c.hits) finish(hits + 1);
  }
  return (
    <>
      <Tally n={hits} of={c.hits} />
      <div className="relative m-3 min-h-0 flex-1">
        <button type="button" aria-label="Mosca" onPointerDown={swat} className="absolute flex h-24 w-24 items-center justify-center transition-[left,top] duration-150 ease-out"
          style={{ left: `calc(${x / 100} * (100% - 6rem))`, top: `calc(${y / 100} * (100% - 6rem))` }}>
          <span style={{ animation: 'shake 0.1s steps(2) infinite' }}><Prop name="fly" size={4.5} /></span>
        </button>
      </div>
    </>
  );
}

function Tally({ n, of }: { n: number; of: number }) {
  return <p className="shrink-0 pt-1 text-center font-display text-3xl leading-none text-beer" role="status">{n} de {of}</p>;
}

function Bottles({ c, finish }: Props<'bottle'>) {
  const [opened, setOpened] = useState(0);
  const from = useRef<{ y: number; at: number } | null>(null);
  function move(e: PointerEvent) {
    const f = from.current;
    if (!f) return;
    // Slow fingers start over from where they are: it takes a jerk, not a stroll
    if (performance.now() - f.at > 350) { from.current = { y: e.clientY, at: performance.now() }; return; }
    if (f.y - e.clientY < 80) return;
    from.current = null; // lift the finger before the next one
    sfx.pop(); buzz(40);
    setOpened(opened + 1);
    if (opened + 1 >= c.count) finish(opened + 1);
  }
  return (
    <div className="flex min-h-0 flex-1 flex-col" onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); from.current = { y: e.clientY, at: performance.now() }; }} onPointerMove={move} onPointerUp={() => { from.current = null; }} data-opened={opened}>
      <Tally n={opened} of={c.count} />
      <div className="relative flex min-h-0 flex-1 items-end justify-center pb-3 [container-type:size]">
        <span className="absolute left-[12%] top-1/2 -translate-y-1/2 font-display text-6xl leading-[0.7] text-lilac" style={{ animation: 'hop 0.7s steps(4) infinite' }} aria-hidden>▲<br />▲<br />▲</span>
        <div key={opened} className="relative" style={{ animation: 'hop 0.2s steps(2) 1' }}>
          {opened < c.count && <span className="absolute left-1/2 top-0 -translate-x-1/2 -translate-y-1/2"><Prop name="bottleCap" size={3.4} /></span>}
          <Prop name="bottle" size="min(70cqh, 60cqw)" />
        </div>
        {opened > 0 && <span key={`t${opened}`} className="absolute left-1/2 top-1/4" style={{ animation: 'rise 0.6s ease-out both' }}><Prop name="bottleCap" size={3.4} /></span>}
      </div>
    </div>
  );
}

function Bill({ c, finish }: Props<'bill'>) {
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 p-3 landscape:flex-row">
      <div className="px px-foam flex min-h-0 flex-1 flex-col items-center justify-center">
        <p className="font-display text-xl leading-none text-ink/70">Bar do Caneco</p>
        <p className={`font-display leading-tight ${c.terms.length > 2 ? 'text-5xl' : 'text-6xl'}`} data-terms={c.terms.join()}>{c.terms.join(' + ')}</p>
      </div>
      <div className="grid flex-1 auto-rows-fr grid-cols-2 gap-1">
        {c.options.map((n, i) => <button key={n} type="button" onPointerDown={() => { sfx.tap(); buzz(20); finish(i); }} className="px px-beer press font-display text-6xl leading-none">{n}</button>)}
      </div>
    </div>
  );
}

const TWISTED: PropName[] = ['noFoam', 'mirrored', 'noHandle', 'half'];
function OddOne({ c, finish }: Props<'odd_one'>) {
  return (
    <div className={`grid min-h-0 flex-1 auto-rows-fr gap-1 p-3 ${c.cells > 12 ? 'grid-cols-4 landscape:grid-cols-7' : 'grid-cols-3 landscape:grid-cols-6'}`}>
      {Array.from({ length: c.cells }, (_, i) => (
        <button key={i} type="button" aria-label={`Copo ${i + 1}`} data-i={i} onPointerDown={() => { sfx.tap(); buzz(20); finish(i); }} className="flex min-h-0 items-center justify-center bg-plum [container-type:size]">
          <Prop name={i === c.odd ? TWISTED[c.twist]! : 'glass'} size="min(80cqw, 84cqh)" />
        </button>
      ))}
    </div>
  );
}

function WhoSays({ c, finish }: Props<'boss_says'>) {
  const boss = c.who === 'caneco';
  return (
    <div className="flex min-h-0 flex-1 flex-col items-center gap-3 p-3 landscape:flex-row">
      <div className="flex min-h-0 flex-1 items-center justify-center gap-2" data-who={c.who}>
        {boss ? <MascotSimple anim="pointing_talking" size={9} /> : <Prop name="waiter" size={8.5} label="Garçom" />}
        <p className="px px-foam max-w-[11rem] px-4 py-3 font-display text-3xl leading-none">{boss ? 'Aperta logo!' : 'Aperta logo, vai!'}</p>
      </div>
      <button type="button" onPointerDown={() => { sfx.stamp(); buzz(40); finish(true); }} className="px px-beer press min-h-0 w-[calc(100%-1rem)] flex-1 font-display text-6xl leading-none landscape:h-[calc(100%-1rem)]">Apertar</button>
    </div>
  );
}

const BEGGING = ['Me aperta!', 'Só um toquinho…', 'É de graça!', 'Ninguém vai ver', 'Prêmio aqui!'];
function HandsOff({ finish }: Props<'hands_off'>) {
  const [i, setI] = useState(0);
  useEffect(() => { const id = setInterval(() => setI((n) => n + 1), 750); return () => clearInterval(id); }, []);
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-5 px-4" onPointerDown={() => { sfx.wrong(); buzz(200); finish(true); }}>
      <p key={i} className="text-center font-display text-5xl leading-none text-foam" style={{ animation: 'hop 0.3s steps(3) 1' }}>{BEGGING[i % BEGGING.length]}</p>
      <span style={{ animation: 'hop 0.35s steps(3) infinite' }}><Prop name="button" size={14} className="landscape:!h-32" /></span>
    </div>
  );
}

function InOrder({ c, finish }: Props<'sequence'>) {
  const [done, setDone] = useState(0);
  const [slip, setSlip] = useState<number | null>(null);
  function tap(k: number) {
    if (k < done) return;
    if (k !== done) { sfx.miss(); buzz(60); setSlip(k); return; }
    sfx.lockIn(k); buzz(20); setSlip(null); setDone(k + 1);
    if (k + 1 >= c.spots.length) finish(k + 1);
  }
  return (
    <div className="grid min-h-0 flex-1 auto-rows-fr grid-cols-4 gap-1 p-3 landscape:grid-cols-8">
      {Array.from({ length: 16 }, (_, cell) => {
        const k = c.spots.indexOf(cell);
        return k < 0 ? <span key={cell} /> : (
          <button key={cell} type="button" aria-label={`Bolacha ${k + 1}`} onPointerDown={() => tap(k)} className="relative flex min-h-0 items-center justify-center [container-type:size]">
            <span className={k < done ? 'opacity-25' : ''} style={slip === k ? { animation: 'shake 0.12s steps(2) 3' } : undefined}><Prop name="coaster" size="min(94cqw, 94cqh)" /></span>
            <span className="absolute font-display text-5xl leading-none text-ink">{k < done ? '' : k + 1}</span>
          </button>
        );
      })}
    </div>
  );
}

function Toast({ c, finish }: Props<'toast'>) {
  const glass = useRef<HTMLDivElement>(null);
  const at = useRef(-50);
  const stopped = useRef(false);
  useFrames((s) => {
    if (stopped.current) return;
    const t = ((s * 1000) / c.swingMs) % 2; // there and back
    at.current = (t < 1 ? t : 2 - t) * 100 - 50;
    if (glass.current) { glass.current.style.left = `${50 + at.current * 0.72}%`; glass.current.dataset['at'] = String(at.current); }
  });
  return (
    <div className="relative flex min-h-0 flex-1 flex-col items-center justify-center" onPointerDown={() => { if (stopped.current) return; stopped.current = true; sfx.clink(); buzz(30); finish(Math.round(at.current * 10) / 10); }}>
      <div className="relative h-60 w-full landscape:h-44">
        {/* The glass that waits, and how close is close enough */}
        <div className="absolute inset-y-0 left-1/2 -translate-x-1/2 bg-lime/25" style={{ width: `${c.tol * 2 * 0.72}%` }} />
        <div className="absolute bottom-0 left-1/2 -translate-x-1/2"><Prop name="glass" size={7} /></div>
        <div ref={glass} className="absolute top-0 -translate-x-1/2" data-testid="loose-glass"><Prop name="mirrored" size={7} /></div>
      </div>
      <p className="mt-6 font-display text-2xl leading-none text-lilac">Toque em qualquer lugar</p>
    </div>
  );
}

const RUB_PX = 90;
function Wipe({ c, finish }: Props<'wipe'>) {
  const [left, setLeft] = useState(() => c.spots.map(() => RUB_PX));
  const now = useRef(left);
  const area = useRef<HTMLDivElement>(null);
  const last = useRef<{ x: number; y: number } | null>(null);
  const [sponge, setSponge] = useState<{ x: number; y: number } | null>(null);
  function rub(e: PointerEvent) {
    const from = last.current;
    if (!from) return;
    const moved = Math.hypot(e.clientX - from.x, e.clientY - from.y);
    last.current = { x: e.clientX, y: e.clientY };
    const box = area.current!.getBoundingClientRect();
    setSponge({ x: e.clientX - box.left, y: e.clientY - box.top });
    let clean = false;
    now.current = now.current.map((n, i) => {
      if (n <= 0) return n;
      const r = area.current!.querySelector(`[data-stain="${i}"]`)!.getBoundingClientRect();
      if (e.clientX < r.left - 12 || e.clientX > r.right + 12 || e.clientY < r.top - 12 || e.clientY > r.bottom + 12) return n;
      const rest = n - moved;
      if (rest <= 0) { clean = true; sfx.lockIn(i); buzz(20); }
      return rest;
    });
    setLeft(now.current);
    if (clean && now.current.every((n) => n <= 0)) finish(c.spots.length);
  }
  return (
    <div ref={area} className="relative m-3 min-h-0 flex-1 bg-[#E0B070] shadow-[inset_0_0_0_0.25rem_#8A4B22]" onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); last.current = { x: e.clientX, y: e.clientY }; rub(e); }}
      onPointerMove={rub} onPointerUp={() => { last.current = null; setSponge(null); }} onPointerCancel={() => { last.current = null; setSponge(null); }}>
      <div className="grid h-full auto-rows-fr grid-cols-3 p-3 landscape:grid-cols-6">
        {Array.from({ length: 12 }, (_, cell) => {
          const i = c.spots.indexOf(cell);
          return <span key={cell} className="flex min-h-0 items-center justify-center">{i >= 0 && <span data-stain={i} data-left={left[i]} style={{ opacity: left[i]! <= 0 ? 0 : 0.35 + (0.65 * left[i]!) / RUB_PX }}><Prop name="stain" size={5} /></span>}</span>;
        })}
      </div>
      {sponge && <span className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2" style={{ left: sponge.x, top: sponge.y }}><Prop name="sponge" size={5.5} /></span>}
    </div>
  );
}
