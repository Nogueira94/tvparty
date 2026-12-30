import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { DIAL_MAX, DIAL_STEP_MS, KEG_COLORS, LAMP_MS, LAMPS, VALVE_LIQUIDS } from '@tv-party-games/shared';
import type { ManualPage, ModuleView } from '@tv-party-games/shared';
import { Icon } from '../../shared/pixel/art.tsx';
import { Keg, KegLabel } from '../../shared/pixel/keg.tsx';
import { buzz, sfx } from '../../audio/sound.ts';

type View<K extends ModuleView['kind']> = Extract<ModuleView, { kind: K }>;
type Page<K extends ManualPage['kind']> = Extract<ManualPage, { kind: K }>;
export type Act = (type: 'touch' | 'hold' | 'release' | 'let-go', data?: { at?: number }) => void;

const HUE = ['#E0352B', '#3F7BE0', '#FFC928', '#4FA23A', '#FFF4DC'];
const DARK = ['#8F1A14', '#1F4796', '#B07F00', '#2A6A1C', '#C9B896'];
/** Dark lettering on the light colours. */
const onHue = (c: number) => (c === 2 || c === 4 ? 'text-ink' : 'text-white');
const colorName = (c: number) => KEG_COLORS[c]!.name;
const capital = (s: string) => s[0]!.toUpperCase() + s.slice(1);

// ─── The barrel: things to touch ─────────────────────────────────────────────

export function ModuleBody({ view, act }: { view: ModuleView; act: Act }) {
  switch (view.kind) {
    case 'hoses': return <Hoses view={view} act={act} />;
    case 'taps': return <Taps view={view} act={act} />;
    case 'valve': return <Valve view={view} act={act} />;
    case 'labels': return <Labels view={view} act={act} />;
    case 'lights': return <Lights view={view} act={act} />;
  }
}

const Tip = ({ children }: { children: ReactNode }) => <p className="text-center text-base leading-tight text-lilac">{children}</p>;

function Hoses({ view, act }: { view: View<'hoses'>; act: Act }) {
  return (
    <>
      <Tip>Conte as cores em voz alta. Tocar corta!</Tip>
      <ol className="flex min-h-0 flex-1 flex-col gap-0.5">
        {view.hoses.map((c, i) => (
          <li key={i} className="flex min-h-0 flex-1">
            <button type="button" aria-label={`Cortar a mangueira ${i + 1}, ${colorName(c)}`} data-at={i} onClick={() => act('touch', { at: i })}
              className="px press flex min-h-0 min-w-0 flex-1 touch-manipulation select-none items-center gap-3 px-2">
              <span className="w-5 shrink-0 text-center font-display text-2xl leading-none text-lilac">{i + 1}</span>
              <span className="relative flex h-[76%] max-h-10 min-w-0 flex-1 items-center justify-center border-y-[0.2rem] border-ink" style={{ background: `linear-gradient(${HUE[c]} 65%, ${DARK[c]} 65%)` }}>
                <span className="absolute inset-x-0 top-[15%] h-[12%] bg-white/35" />
                <span className={`relative font-display text-2xl leading-none ${onHue(c)}`}>{capital(colorName(c))}</span>
              </span>
            </button>
          </li>
        ))}
      </ol>
    </>
  );
}

function Taps({ view, act }: { view: View<'taps'>; act: Act }) {
  return (
    <>
      <p className="px px-night flex items-center justify-center gap-3 px-3 py-1.5 text-center" data-testid="pressure" data-n={view.pressure}><span className="text-lg font-semibold">Pressão</span><span className="font-display text-4xl leading-none text-beer">{view.pressure}</span></p>
      <div className="grid min-h-0 flex-1 auto-rows-fr grid-cols-2 gap-1 landscape:grid-cols-4">
        {view.taps.map((name, i) => {
          const open = view.open.includes(i);
          return (
            <button key={name} type="button" aria-label={open ? `${name}, aberta` : `Abrir ${name}`} data-at={i} disabled={open} onClick={() => act('touch', { at: i })}
              className={`px press flex min-h-0 min-w-0 touch-manipulation select-none flex-col items-center justify-center gap-2 px-1 ${open ? 'px-lime' : 'px-foam'}`}>
              <Keg art={open ? 'open' : 'tap'} size={4.6} />
              <span className="font-display text-[1.65rem] leading-none">{name}</span>
            </button>
          );
        })}
      </div>
    </>
  );
}

/** Held with a finger: a lamp comes on and the dial turns. Letting go sends the number on the screen. */
function Valve({ view, act }: { view: View<'valve'>; act: Act }) {
  const since = useRef<number | null>(null);
  const [heldMs, setHeldMs] = useState<number | null>(null);
  const lamp = heldMs !== null && heldMs >= LAMP_MS ? view.lamp : null;
  const number = heldMs !== null && lamp !== null ? (Math.floor((heldMs - LAMP_MS) / DIAL_STEP_MS) % DIAL_MAX) + 1 : 0;
  const shown = useRef(0);
  shown.current = number;

  const hold = () => { if (since.current !== null) return; since.current = performance.now(); setHeldMs(0); sfx.tap(); buzz(20); act('hold'); };
  const end = (how: 'release' | 'let-go') => { if (since.current === null) return; since.current = null; setHeldMs(null); act(how, how === 'release' ? { at: shown.current } : undefined); };
  const slip = useRef(end);
  slip.current = end;

  useEffect(() => {
    // Came back to a valve the server still thinks is held
    if (view.lamp !== null) act('let-go');
    const id = setInterval(() => { if (since.current !== null) setHeldMs(performance.now() - since.current); }, 60);
    const drop = () => slip.current('let-go');
    window.addEventListener('blur', drop);
    document.addEventListener('visibilitychange', drop);
    return () => { clearInterval(id); window.removeEventListener('blur', drop); document.removeEventListener('visibilitychange', drop); drop(); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { if (number) sfx.tick(); }, [number]);
  useEffect(() => { if (lamp !== null) { sfx.lamp(lamp); buzz(40); } }, [lamp]);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2 landscape:flex-row">
      <div className="px px-night flex shrink-0 items-center justify-between gap-2 px-4 py-2 landscape:w-[45%] landscape:flex-col landscape:justify-center" aria-live="polite">
        <div className="min-w-0 text-left landscape:text-center">
          <p className="font-display text-3xl leading-none text-beer" data-testid="liquid" data-n={view.liquid}>Válvula de {VALVE_LIQUIDS[view.liquid]!.toLowerCase()}</p>
          <p className="mt-1.5 flex h-7 items-center gap-2 text-lg font-semibold leading-none landscape:justify-center" data-testid="lamp" data-n={lamp ?? ''}>
            <span className="h-6 w-6 shrink-0 border-[0.2rem] border-ink" style={{ background: lamp === null ? '#1C0C33' : HUE[lamp] }} />{lamp === null ? (heldMs === null ? 'Luz apagada' : 'Espere a luz…') : `Luz ${colorName(lamp)}`}
          </p>
        </div>
        <span className="flex h-20 w-20 shrink-0 items-center justify-center bg-ink font-display text-7xl leading-none text-foam" data-testid="dial">{number || '–'}</span>
      </div>
      <button type="button" aria-label="Segurar a válvula" data-testid="valve"
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); hold(); }} onPointerUp={() => end('release')} onPointerCancel={() => end('let-go')} onContextMenu={(e) => e.preventDefault()}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (!e.repeat) hold(); } }} onKeyUp={(e) => { if (e.key === 'Enter' || e.key === ' ') end('release'); }}
        className={`px flex min-h-0 flex-1 touch-none select-none flex-col items-center justify-center gap-3 [-webkit-touch-callout:none] ${heldMs === null ? 'px-foam' : 'translate-y-1 [--bg:#F0DDB8]'} text-ink`}>
        <span className="transition-transform duration-100 ease-linear" style={{ transform: `rotate(${Math.round((heldMs ?? 0) / 120) * 15}deg)` }}><Keg art="wheel" size={7.5} /></span>
        <span className="font-display text-3xl leading-none">{heldMs === null ? 'Segure' : 'Solte no número certo'}</span>
      </button>
    </div>
  );
}

function Labels({ view, act }: { view: View<'labels'>; act: Act }) {
  return (
    <>
      <Tip>Descreva e toque na ordem do manual</Tip>
      <div className="grid min-h-0 flex-1 auto-rows-fr grid-cols-2 gap-1 landscape:grid-cols-4">
        {view.labels.map((label, i) => {
          const at = view.pressed.indexOf(i);
          return (
            <button key={label} type="button" data-at={i} disabled={at >= 0} onClick={() => act('touch', { at: i })}
              className={`px press relative flex min-h-0 min-w-0 touch-manipulation select-none items-center justify-center p-2 ${at >= 0 ? 'px-lime' : 'px-foam'}`}>
              <KegLabel index={label} size="min(7.5rem, 62%)" />
              {at >= 0 && <span className="absolute right-2 top-1 font-display text-3xl leading-none">{at + 1}</span>}
            </button>
          );
        })}
      </div>
    </>
  );
}

const ON_MS = 480, NEXT_MS = 740, REST_MS = 1_500;

function Lights({ view, act }: { view: View<'lights'>; act: Act }) {
  const { flashes, stage, stages, typed } = view;
  const from = useRef(performance.now() + 700);
  const [step, setStep] = useState(-1);
  const [pressed, setPressed] = useState<number | null>(null);
  // Every new stage starts the show again
  useEffect(() => { from.current = performance.now() + 900; setStep(-1); }, [stage]);
  useEffect(() => {
    const id = setInterval(() => {
      const t = performance.now() - from.current, loop = flashes.length * NEXT_MS + REST_MS, at = t % loop, i = Math.floor(at / NEXT_MS);
      setStep(t >= 0 && i < flashes.length && at % NEXT_MS < ON_MS ? i : -1);
    }, 50);
    return () => clearInterval(id);
  }, [flashes.length]);
  const lit = step >= 0 ? flashes[step] ?? null : null;
  useEffect(() => { if (step >= 0 && flashes[step] !== undefined) sfx.lamp(flashes[step]!); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [step]);

  const press = (i: number) => {
    // The show waits while somebody is answering
    from.current = performance.now() + 2_800; setStep(-1); setPressed(i); setTimeout(() => setPressed(null), 180);
    sfx.lamp(i); act('touch', { at: i });
  };
  return (
    <>
      <div className="flex items-center justify-center gap-3">
        <span className="text-base text-lilac">Olhe, pergunte e responda</span>
        <span className="flex gap-1.5" role="img" aria-label={`Etapa ${stage} de ${stages}`} data-testid="stage" data-n={stage} data-typed={typed}>{Array.from({ length: stages }, (_, i) => <span key={i} className={`h-4 w-4 border-[0.15rem] border-ink ${i < stage - 1 ? 'bg-lime' : i === stage - 1 ? 'bg-beer' : 'bg-plum'}`} />)}</span>
      </div>
      <div className="grid min-h-0 flex-1 auto-rows-fr grid-cols-2 gap-1 landscape:grid-cols-4" data-testid="lights" data-lit={lit ?? ''} data-step={step}>
        {Array.from({ length: LAMPS }, (_, c) => {
          const on = lit === c || pressed === c;
          return (
            <button key={c} type="button" aria-label={capital(colorName(c))} data-at={c} onClick={() => press(c)}
              className={`px relative flex min-h-0 min-w-0 touch-manipulation select-none items-end justify-center pb-3 ${on ? '[--line:#FFFFFF]' : ''}`} style={{ ['--bg' as string]: on ? HUE[c] : `color-mix(in srgb, ${HUE[c]} 42%, #1C0C33)` }}>
              {on && <span className="absolute inset-0 flex items-center justify-center text-white"><span className="block h-1/3 w-1/2 bg-white/80" /></span>}
              <span className={`relative font-display text-2xl leading-none ${on ? onHue(c) : 'text-white'}`}>{capital(colorName(c))}</span>
            </button>
          );
        })}
      </div>
    </>
  );
}

// ─── The manual: things to read out loud ─────────────────────────────────────

interface Reading { half: 1 | 2 | null; other: string }

export function PageBody({ page, half, other }: { page: ManualPage } & Reading) {
  switch (page.kind) {
    case 'hoses': return <HosesPage page={page} half={half} other={other} />;
    case 'taps': return <TapsPage page={page} half={half} other={other} />;
    case 'valve': return <ValvePage page={page} half={half} other={other} />;
    case 'labels': return <LabelsPage page={page} half={half} other={other} />;
    case 'lights': return <LightsPage page={page} half={half} other={other} />;
  }
}

const How = ({ children }: { children: ReactNode }) => <p className="text-base leading-snug">{children}</p>;
const Rest = ({ children }: { children: ReactNode }) => <p className="bg-ink/10 px-2 py-1.5 text-base font-semibold leading-snug" data-testid="other-half">{children}</p>;
const Swatch = ({ c, big = false }: { c: number; big?: boolean }) => (
  <span className="flex min-w-0 items-center gap-2"><span className={`shrink-0 border-[0.2rem] border-ink ${big ? 'h-6 w-6' : 'h-5 w-5'}`} style={{ background: HUE[c] }} /><span className="font-semibold">{capital(colorName(c))}</span></span>
);

function HosesPage({ page, half, other }: { page: Page<'hoses'> } & Reading) {
  return (
    <>
      <How>Vale a <b>primeira</b> regra que servir.</How>
      {half === 2 && <Rest>Antes, as regras 1 a {page.of / 2}, com {other}.</Rest>}
      <ol className="flex flex-col gap-1.5">
        {page.rules.map((r) => <li key={r.n} className="flex gap-2 text-base leading-snug" data-testid="rule" data-n={r.n}><span className="w-6 shrink-0 text-center font-display text-3xl leading-[0.9] text-[#C93F27]">{r.n}</span><span>{r.text}</span></li>)}
      </ol>
      {half === 1 && <Rest>Nenhuma serviu? As regras {page.of / 2 + 1} a {page.of} estão com {other}.</Rest>}
    </>
  );
}

function TapsPage({ page, half, other }: { page: Page<'taps'> } & Reading) {
  const down = 'de cima para baixo', up = 'de baixo para cima';
  return (
    <>
      <How>Abra as quatro na ordem desta lista:</How>
      <ul className="text-base leading-snug" data-testid="direction" data-below={page.below} data-low={page.lowGoesDown ? 'down' : 'up'}>
        <li>Pressão <b>menor que {page.below}</b>: {page.lowGoesDown ? down : up}</li>
        <li>Pressão <b>{page.below} ou mais</b>: {page.lowGoesDown ? up : down}</li>
      </ul>
      {half === 2 && <Rest>Linhas 1 a {page.of / 2} com {other}.</Rest>}
      <ol className={`grid gap-x-2 gap-y-1 ${half ? '' : 'grid-flow-col grid-cols-2 grid-rows-4'}`}>
        {page.names.map((x) => <li key={x.n} className="flex items-center gap-1.5 text-lg font-semibold leading-tight" data-testid="tap-name"><span className="w-4 shrink-0 text-center font-display text-2xl leading-none text-[#C93F27]">{x.n}</span><span>{x.name}</span></li>)}
      </ol>
      {half === 1 && <Rest>Linhas {page.of / 2 + 1} a {page.of} com {other}.</Rest>}
    </>
  );
}

function ValvePage({ page, half, other }: { page: Page<'valve'> } & Reading) {
  return (
    <>
      <How>Segure até a luz acender. Continue segurando e solte quando o mostrador chegar no número:</How>
      <table className="w-full border-collapse text-left text-lg">
        <thead><tr><th className="py-1 font-semibold">Luz</th>{VALVE_LIQUIDS.map((x) => <th key={x} className="py-1 text-center font-semibold">{x}</th>)}</tr></thead>
        <tbody>{page.rows.map((r) => <tr key={r.lamp} className="border-t-[0.2rem] border-ink/20" data-testid="valve-row" data-lamp={r.lamp}><td className="py-1.5"><Swatch c={r.lamp} /></td>{r.at.map((n, i) => <td key={i} className="py-1 text-center font-display text-4xl leading-none text-[#C93F27]">{n}</td>)}</tr>)}</tbody>
      </table>
      {half && <Rest>As outras luzes estão com {other}.</Rest>}
    </>
  );
}

function LabelsPage({ page, half, other }: { page: Page<'labels'> } & Reading) {
  const rest = <>Não está aqui? {other} tem outras duas colunas.</>;
  return (
    <div className="flex flex-col gap-2 landscape:flex-row landscape:gap-4">
      <div className="landscape:w-[38%]"><How>Só uma coluna tem os <b>quatro</b>. Toque na ordem dela, de cima para baixo.</How>{half && <div className="mt-2 portrait:hidden"><Rest>{rest}</Rest></div>}</div>
      <div className="flex min-h-0 justify-center gap-1.5 landscape:flex-1">
        {page.columns.map((column, k) => (
          <ol key={k} className={`flex min-w-0 flex-1 flex-col items-center gap-1.5 bg-ink/10 py-1.5 landscape:gap-1 landscape:py-1 ${half ? 'max-w-[7rem]' : 'max-w-[5rem]'}`} data-testid="column" data-labels={column.join()}>
            {column.map((x) => <li key={x} className="flex"><KegLabel index={x} size="clamp(1.8rem, 5.8vh, 2.9rem)" /></li>)}
          </ol>
        ))}
      </div>
      {half && <div className="landscape:hidden"><Rest>{rest}</Rest></div>}
    </div>
  );
}

function LightsPage({ page, half, other }: { page: Page<'lights'> } & Reading) {
  return (
    <>
      <How>Para cada luz que piscar, aperte outra. A cada etapa entra mais uma, sempre desde o começo.</How>
      <table className="w-full border-collapse text-left text-lg">
        <thead><tr><th className="py-1 font-semibold">Piscou</th><th aria-hidden /><th className="py-1 font-semibold">Aperte</th></tr></thead>
        <tbody>{page.rows.map((r) => <tr key={r.from} className="border-t-[0.2rem] border-ink/20" data-testid="light-row" data-from={r.from} data-to={r.to}><td className="py-2"><Swatch c={r.from} big /></td><td className="text-[#C93F27]"><Icon name="arrow" size={1.5} /></td><td className="py-2"><Swatch c={r.to} big /></td></tr>)}</tbody>
      </table>
      {half && <Rest>As outras duas cores estão com {other}.</Rest>}
    </>
  );
}
