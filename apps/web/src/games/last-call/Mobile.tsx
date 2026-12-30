import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useLastCall } from './context.tsx';
import { Lives } from './Lives.tsx';
import { Task } from './Tasks.tsx';
import { getSocket } from '../../socket.ts';
import { Avatar } from '../../shared/components/Avatar.tsx';
import { BeerTimer } from '../../shared/components/BeerTimer.tsx';
import { Icon, Snack } from '../../shared/pixel/art.tsx';
import { Prop } from '../../shared/pixel/last-call.tsx';
import { Notice } from '../../mobile/components/Phone.tsx';
import { TEAMS } from '../../theme/teams.ts';
import { ORDERS } from '../../types/last-call.ts';
import { buzz, sfx } from '../../audio/sound.ts';

const NAPKIN_MS = 1_100;

export default function LastCallMobile() {
  const { pub, priv, room, myPlayerId } = useLastCall();
  const me = myPlayerId ?? '';
  const players = room?.players ?? [];
  const team = pub.teams ? (pub.teams[1].ids.includes(me) ? 1 : 0) : null;
  const lives = pub.lives?.[me] ?? 1;
  const v = pub.subPhase === 'verdict' ? pub.verdict : null;
  const lost = v?.losers.includes(me) ?? false;
  const back = v?.back.includes(me) ?? false;
  const playing = pub.mode === 'group' || lives > 0;
  const result = pub.subPhase === 'live' ? (priv?.result ?? null) : null;

  useEffect(() => { if (result !== null) { if (result) { sfx.sent(); buzz(30); } else { sfx.wrong(); buzz(180); } } }, [result]);
  useEffect(() => { if (lost) { sfx.leave(); buzz([80, 60, 80]); } else if (back) { sfx.correct(); buzz([30, 40, 80]); } }, [lost, back]);

  if (pub.subPhase === 'teams' && pub.teams && team !== null) {
    const mates = players.filter((p) => p.id !== me && pub.teams![team].ids.includes(p.id)).map((p) => p.name);
    return (
      <Notice icon={<Snack index={TEAMS[team].snack} size={9} />} title={<span style={{ color: TEAMS[team].color }}>{TEAMS[team].name}</span>}>
        Você joga com <b>{mates.join(', ')}</b>
      </Notice>
    );
  }

  if (pub.subPhase === 'end') {
    const won = pub.champions.includes(me) || (team !== null && (pub.wonBy === team || pub.wonBy === null));
    const champ = players.find((p) => p.id === pub.champions[0]);
    return (
      <Notice anim={won ? 'holding_trophy' : 'dancing'} tone={won ? 'beer' : 'foam'} title={won ? (team !== null ? 'Seu time levou a rodada!' : 'A saideira é sua!') : team !== null ? 'Seu time secou primeiro' : `${champ?.name ?? 'Alguém'} levou a rodada`}>
        {pub.teams ? <>Chope <b className="text-beer">{pub.teams[0].score}</b> × <b className="text-beer">{pub.teams[1].score}</b> Petisco</> : <>Você fez <b className="text-beer">{pub.points[me] ?? 0} pontos</b> nesta rodada</>}
      </Notice>
    );
  }

  const mine = pub.lives ? <Lives left={lives} max={pub.maxLives} size={1.75} /> : team !== null && pub.pools && (
    <span className="flex items-center gap-1.5 font-display text-3xl leading-none" style={{ color: TEAMS[team].color }} aria-label={`${pub.pools[team]} chopes do time`}><Snack index={TEAMS[team].snack} size={1.6} />{pub.pools[team]}</span>
  );

  if (!playing) return <Pest />;

  if (v) {
    const best = v.best?.id === me;
    return (
      <Screen top={mine}>
        <Notice anim={lost ? 'sad' : best || back ? 'woohoo' : v.forgiven ? 'laughing' : 'thumbs_up'} tone={lost ? 'ember' : best || back ? 'beer' : v.forgiven ? 'foam' : 'lime'}
          title={lost ? 'Lá se foi um chope' : back ? 'Você voltou!' : v.forgiven ? 'A casa perdoa' : best ? 'Foi o melhor!' : 'Salvo!'}>
          {lost ? (priv?.result === true ? 'Você acertou, mas ficou entre os últimos.' : 'Não deu desta vez.') : back ? 'Seu guardanapo funcionou.' : v.forgiven ? 'Todo mundo errou, ninguém paga.' : null}
        </Notice>
      </Screen>
    );
  }

  const order = pub.kind ? ORDERS[pub.kind] : null;
  if (pub.subPhase === 'order' || !pub.challenge) {
    return (
      <Screen top={mine}>
        <div className="flex flex-1 flex-col items-center justify-center gap-4 px-5 text-center" role="status">
          <h1 key={pub.no} className="font-display text-6xl leading-none text-beer" style={{ animation: 'hop 0.35s steps(4) 2' }}>{order?.shout}</h1>
          <p className="max-w-xs text-xl font-semibold leading-snug">{order?.how}</p>
        </div>
      </Screen>
    );
  }

  if (result !== null) {
    return (
      <Screen top={mine}>
        <Notice icon={<span className={result ? 'text-lime' : 'text-ember'}><Icon name={result ? 'check' : 'cross'} size={6} /></span>} tone={result ? 'lime' : 'ember'} title={result ? 'Feito!' : 'Errou!'}>
          Esperando a mesa: {pub.doneIds.length} de {pub.lives ? Object.values(pub.lives).filter((n) => n > 0).length : players.filter((p) => p.connected).length}
        </Notice>
      </Screen>
    );
  }

  return (
    <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
      <div className="flex shrink-0 items-center gap-3 px-3 pt-2">
        <BeerTimer leftMs={pub.timeLeftMs} totalMs={pub.totalTimeMs} compact />{mine}
      </div>
      <p className="shrink-0 px-3 pt-1 text-center text-base font-semibold text-lilac landscape:hidden">{order?.how}</p>
      <Task key={`${pub.round}-${pub.no}`} challenge={pub.challenge} no={pub.no} leftMs={pub.timeLeftMs} totalMs={pub.totalTimeMs} />
      {priv?.napkinFrom && <FlyingNapkin key={pub.no} from={priv.napkinFrom} />}
    </div>
  );
}

function Screen({ top, children }: { top: ReactNode; children: ReactNode }) {
  return <div className="flex min-h-0 flex-1 flex-col"><div className="flex h-10 shrink-0 items-center justify-center pt-2">{top}</div>{children}</div>;
}

/** It really is in the way, for about a second. */
function FlyingNapkin({ from }: { from: string }) {
  const [here, setHere] = useState(true);
  useEffect(() => { sfx.splat(); buzz([20, 30, 60]); const id = setTimeout(() => setHere(false), NAPKIN_MS); return () => clearTimeout(id); }, []);
  if (!here) return null;
  return (
    <div className="absolute inset-0 z-20 flex flex-col items-center justify-center" onPointerDown={(e) => e.stopPropagation()} data-testid="flying-napkin">
      <span style={{ animation: 'hop 0.2s steps(2) 1' }}><Prop name="paperBall" size="max(125vw, 95vh)" /></span>
      <p className="px px-beer absolute px-4 py-2 text-center font-display text-3xl leading-none">Presente de {from}!</p>
    </div>
  );
}

/** Out of beer, not out of the game. */
function Pest() {
  const { pub, priv, room } = useLastCall();
  const standing = (room?.players ?? []).filter((p) => (pub.lives?.[p.id] ?? 0) > 0 && p.connected);
  const target = standing.find((p) => p.id === priv?.aim);
  const threw = useRef(false);
  if (priv?.aim) threw.current = true;

  if (priv?.canThrow) {
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-2 px-3 pb-3 pt-3">
        <h1 className="text-center font-display text-3xl leading-none text-beer">{target ? `Mirando em ${target.name}` : 'Você é o Chato do Bar'}</h1>
        <p className="text-center text-base leading-snug text-lilac">{target ? 'Se essa pessoa perder um chope, você volta.' : 'Você tem 1 guardanapo por rodada. Em quem vai jogar?'}</p>
        <div className="scroll-soft grid min-h-0 flex-1 auto-rows-min grid-cols-3 content-start gap-1 overflow-y-auto landscape:grid-cols-6">
          {standing.map((p) => (
            <button key={p.id} type="button" aria-pressed={p.id === priv.aim} onClick={() => { sfx.tap(); buzz(30); getSocket().emit('game:action', { type: 'throw', data: { targetId: p.id } }, () => {}); }}
              className={`px press flex min-w-0 flex-col items-center gap-1 px-1 py-2 [--n:0.1875rem] ${p.id === priv.aim ? 'px-beer' : ''}`}>
              <Avatar avatarId={p.avatarId} size={3} /><span className="w-full truncate text-center text-base font-semibold leading-tight">{p.name}</span>
            </button>
          ))}
        </div>
      </div>
    );
  }
  const final = standing.length <= 2;
  return (
    <Notice icon={<Prop name="paperBall" size={7} />} title={target ? 'Lá vai o guardanapo!' : 'Você está sem chope'}>
      {target ? <>Tomara que <b>{target.name}</b> erre.</> : final ? 'É a final: agora só dá para torcer.' : threw.current ? 'Seu guardanapo já foi. Atrapalhe com a voz!' : 'Prepare a pontaria: já já é sua vez de atrapalhar.'}
    </Notice>
  );
}
