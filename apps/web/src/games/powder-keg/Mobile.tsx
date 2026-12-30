import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { MAX_ERRORS, MODULE_NAMES } from '@tv-party-games/shared';
import type { ModuleKind, PowderKegPrivateState, PublicKeg } from '@tv-party-games/shared';
import { usePowderKeg } from './context.tsx';
import { clockText, useFuse } from './fuse.ts';
import { ModuleBody, PageBody } from './Modules.tsx';
import type { Act } from './Modules.tsx';
import { getSocket } from '../../socket.ts';
import { Notice } from '../../mobile/components/Phone.tsx';
import { Icon, Snack } from '../../shared/pixel/art.tsx';
import { Keg } from '../../shared/pixel/keg.tsx';
import { teamAt } from '../../theme/teams.ts';
import { buzz, sfx } from '../../audio/sound.ts';

export default function PowderKegMobile() {
  const { pub, priv, room, myPlayerId } = usePowderKeg();
  const me = myPlayerId ?? '';
  const k = pub.teams.findIndex((t) => t.ids.includes(me));
  const keg = pub.teams[k];
  const angry = useMyNews(k, me);
  const nameOf = (id: string | null | undefined) => room?.players.find((p) => p.id === id)?.name ?? '';
  if (!keg) return null;
  const team = teamAt(k);

  if (pub.subPhase === 'teams') {
    return <Notice icon={<Snack index={team.snack} size={9} />} title={<span style={{ color: team.color }}>{team.name}</span>}>Você joga com <b>{keg.ids.filter((id) => id !== me).map(nameOf).join(' e ')}</b></Notice>;
  }
  if (pub.subPhase === 'intro') {
    const hands = priv?.role === 'barrel', both = priv?.role === 'both';
    return (
      <Notice icon={<span className="landscape:hidden"><Keg art={hands || both ? 'keg' : 'manual'} size={8} /></span>} tone="beer" title={both ? 'Você está por sua conta' : hands ? 'Você está no barril' : priv?.half ? 'Você tem metade do manual' : 'Você tem o manual'}>
        {both ? 'Faltou gente no seu time. O barril e o manual são seus.'
          : hands ? <>Descreva tudo em voz alta. {keg.manualIds.map(nameOf).join(' e ')} {keg.manualIds.length > 1 ? 'dizem' : 'diz'} o que fazer.</>
          : <>{nameOf(keg.barrelId)} está no barril. Pergunte o que tem lá e procure no manual.{priv?.half && <> A outra metade está com <b>{nameOf(priv.half.otherId)}</b>.</>}</>}
        <span className="mt-3 block font-bold text-lilac">Nada de mostrar a tela!</span>
      </Notice>
    );
  }
  if (pub.subPhase === 'end' || keg.state !== 'lit') {
    const won = pub.winner === k, over = pub.subPhase === 'end';
    return (
      <Notice icon={<Keg art={keg.state === 'boom' ? 'boom' : 'safe'} size={9} />} tone={won || keg.state === 'disarmed' ? 'lime' : keg.state === 'boom' ? 'ember' : 'foam'}
        title={keg.state === 'boom' ? 'Cabum!' : keg.state === 'disarmed' ? 'Vocês desarmaram!' : won ? 'Só sobrou o seu barril!' : 'Outro time foi mais rápido'}>
        {over ? <>
          {won ? 'A rodada é de vocês.' : pub.winner === null ? 'Explodiu tudo. Ninguém ganhou a rodada.' : `A rodada é do ${teamAt(pub.winner).name}.`}
          <span className="mt-2 block font-display text-4xl leading-none text-beer">+{keg.gained}</span>
          <span className="mt-1 block text-base text-lilac">{keg.done} de {pub.kinds.length} módulos</span>
        </> : keg.errors >= MAX_ERRORS ? 'Três erros. Agora é torcer contra os outros.' : 'Acabou o pavio. Agora é torcer contra os outros.'}
      </Notice>
    );
  }
  return priv?.role ? <Desk keg={keg} priv={priv} other={nameOf(priv.half?.otherId)} angry={angry} /> : <Notice anim="running" title="Voltando para o barril…" />;
}

/** Only what happened to this team. Returns the number of the last mistake for a moment, to show it. */
function useMyNews(team: number, me: string): number | null {
  const { pub } = usePowderKeg();
  const last = pub.news[pub.news.length - 1]?.n ?? 0;
  const seen = useRef({ round: pub.round, n: last });
  const [angry, setAngry] = useState<number | null>(null);
  useEffect(() => {
    let calm: ReturnType<typeof setTimeout> | undefined;
    for (const { n, team: t, kind, byId } of pub.news) {
      if (n <= seen.current.n || t !== team) continue;
      if (kind === 'solved') { sfx.ding(n); buzz(byId === me ? [30, 30, 60] : 30); }
      else if (kind === 'error') { sfx.wrong(); buzz([180, 60, 180]); setAngry(n); calm = setTimeout(() => setAngry(null), 1_600); }
      else if (kind === 'boom') { sfx.boom(); buzz([80, 40, 500]); }
      else { sfx.correct(); buzz([30, 40, 30, 40, 200]); }
    }
    seen.current = { round: pub.round, n: last };
    return () => { clearTimeout(calm); setAngry(null); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [last]);
  return angry;
}

/** The clock, the mistakes and one tab per module; under them the barrel, the manual, or both in turns. */
function Desk({ keg, priv, other, angry }: { keg: PublicKeg; priv: PowderKegPrivateState; other: string; angry: number | null }) {
  const [reading, setReading] = useState(false);
  const manual = priv.role === 'manual' || (priv.role === 'both' && reading);
  const kinds: ModuleKind[] = (manual ? priv.pages : priv.modules).map((x) => x.kind);
  const [chosen, setChosen] = useState<ModuleKind | null>(null);
  const kind = chosen && kinds.includes(chosen) ? chosen : kinds.find((x) => !priv.solved.includes(x)) ?? kinds[0];
  const i = priv.modules.findIndex((m) => m.kind === kind), view = priv.modules[i], page = priv.pages.find((p) => p.kind === kind);
  const left = useFuse(keg, true), hurry = left <= 30_000;

  // Done with this one: on to the next, after a moment to enjoy it
  const finished = !manual && !!view?.solved, solved = priv.solved.length;
  useEffect(() => {
    if (!finished) return;
    const id = setTimeout(() => setChosen(priv.modules.find((m) => !m.solved)?.kind ?? null), 900);
    return () => clearTimeout(id);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finished, solved, kind]);

  if (!kind) return <Notice anim="running" title="Voltando para o barril…" />;
  const act: Act = (type, data = {}) => {
    if (type === 'touch') { sfx.tap(); buzz(15); }
    getSocket().emit('game:action', { type, data: { module: i, ...data } }, () => {});
  };
  return (
    <div className={`flex min-h-0 flex-1 flex-col gap-1.5 px-2 pb-3 pt-1.5 landscape:flex-row landscape:pt-2 ${angry ? 'bg-[#5A1420]' : ''}`} style={angry ? { animation: 'shake 0.12s steps(2) 5' } : undefined} data-testid="desk" data-role={priv.role}>
      <div className="flex shrink-0 flex-col gap-1.5 landscape:w-[8.6rem]">
        <div className="flex h-9 items-center justify-between gap-3 px-1">
          <span role="timer" aria-label={`${clockText(left)} de pavio`} className={`font-display text-4xl leading-none tabular-nums ${hurry ? 'text-ember' : 'text-beer'}`}>{clockText(left)}</span>
          {keg.waiting && <span className="min-w-0 truncate text-base font-semibold text-cyan landscape:hidden">Sem sinal</span>}
          {!keg.waiting && keg.speed > 1 && <span className="min-w-0 truncate text-base font-semibold text-ember landscape:hidden">Mais rápido!</span>}
          <span className="flex shrink-0 gap-1" role="img" aria-label={`${keg.errors} de ${MAX_ERRORS} erros`}>{Array.from({ length: MAX_ERRORS }, (_, n) => <span key={n} className={n < keg.errors ? 'text-ember' : 'text-lilac/25'}><Icon name="cross" size={1.3} /></span>)}</span>
        </div>
        {priv.role === 'both' && (
          <div className="flex gap-0.5" role="group" aria-label="O que ver">
            {([[false, 'Barril', 'keg'], [true, 'Manual', 'book']] as const).map(([to, label, icon]) => (
              <button key={label} type="button" aria-pressed={reading === to} onClick={() => { sfx.tap(); setReading(to); setChosen(kind); }} className={`px press flex min-w-0 flex-1 items-center justify-center gap-1.5 py-1.5 font-display text-2xl leading-none landscape:px-0 landscape:text-lg ${reading === to ? 'px-foam' : 'text-lilac'}`}><Icon name={icon} size={1.2} className="landscape:hidden" />{label}</button>
            ))}
          </div>
        )}
        <div role="tablist" aria-label="Módulos" className="flex gap-0.5 landscape:grid landscape:grid-cols-2">
          {kinds.map((x) => {
            const done = priv.solved.includes(x);
            return (
              <button key={x} type="button" role="tab" aria-selected={x === kind} aria-label={`${MODULE_NAMES[x]}${done ? ', desarmado' : ''}`} data-kind={x} onClick={() => { sfx.tap(); setChosen(x); }}
                className={`px press flex h-10 min-w-0 flex-1 items-center justify-center ${x === kind ? 'px-beer' : done ? 'px-lime opacity-60' : 'text-lilac'}`}><Icon name={done ? 'check' : x} size={1.6} /></button>
            );
          })}
        </div>
      </div>

      <section role="tabpanel" aria-label={MODULE_NAMES[kind]} className="flex min-h-0 min-w-0 flex-1 flex-col gap-1.5" data-testid="panel" data-kind={kind}>
        {manual ? (
          <div className="px px-foam scroll-soft min-h-0 flex-1 overflow-y-auto px-3 py-2">
            {/* Tall phones have room for bigger letters */}
            <div className="flex flex-col gap-2 [@media(min-height:700px)]:[zoom:1.2]">
            <Title done={priv.solved.includes(kind)}>{MODULE_NAMES[kind]}</Title>
            {page && <PageBody page={page} half={priv.half?.part ?? null} other={other} />}
            </div>
          </div>
        ) : view && (
          <>
            <h1 className="text-center font-display text-3xl leading-none text-beer landscape:hidden">{MODULE_NAMES[kind]}</h1>
            {view.solved ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-4 text-lime" role="status"><Icon name="check" size={7} /><p className="font-display text-4xl leading-none">Desarmado!</p></div>
            ) : <ModuleBody key={kind} view={view} act={act} />}
          </>
        )}
      </section>
      {angry !== null && <p role="alert" className="pointer-events-none absolute inset-x-0 bottom-6 z-10 flex justify-center"><span className="px px-foam px-5 py-3 text-center font-display text-3xl leading-none text-[#C93F27]">Errado! O pavio acelerou</span></p>}
    </div>
  );
}

const Title = ({ done, children }: { done: boolean; children: ReactNode }) => (
  <h1 className="flex items-center gap-2 font-display text-3xl leading-none">{children}{done && <span className="flex items-center gap-1 text-xl text-[#2E6E22]"><Icon name="check" size={1.1} />desarmado</span>}</h1>
);
