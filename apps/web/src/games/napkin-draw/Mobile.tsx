import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { useNapkinDraw } from './context.tsx';
import { Mask } from './Mask.tsx';
import { Pad } from './Pad.tsx';
import { getSocket } from '../../socket.ts';
import { Avatar } from '../../shared/components/Avatar.tsx';
import { BeerTimer } from '../../shared/components/BeerTimer.tsx';
import { useShort } from '../../hooks/useShort.ts';
import { Button } from '../../shared/components/Button.tsx';
import { Icon, Snack } from '../../shared/pixel/art.tsx';
import { MascotSimple } from '../../shared/mascot/Mascot.tsx';
import { Notice } from '../../mobile/components/Phone.tsx';
import { TEAMS } from '../../theme/teams.ts';
import { counts } from '../../types/napkin-draw.ts';
import { buzz, sfx } from '../../audio/sound.ts';

const act = (type: string, data: unknown, done?: () => void) => getSocket().emit('game:action', { type, data }, () => done?.());

export default function NapkinDrawMobile() {
  const { pub, priv, room, myPlayerId } = useNapkinDraw();
  const me = myPlayerId ?? '';
  const players = room?.players ?? [];
  const drawing = pub.drawerId === me;
  const place = pub.hits.findIndex((h) => h.id === me);
  const team = pub.teams ? (pub.teams[1].ids.includes(me) ? 1 : 0) : null;
  const called = pub.subPhase === 'choosing' && drawing;

  useEffect(() => { if (called) { sfx.turn(); buzz([60, 40, 60]); } }, [called]);
  const got = pub.subPhase === 'drawing' && place >= 0;
  useEffect(() => { if (got) { sfx.correct(); buzz([30, 40, 80]); } }, [got]);

  const timer = <div className="flex px-1"><BeerTimer leftMs={pub.timeLeftMs} totalMs={pub.totalTimeMs} compact /></div>;

  if (pub.subPhase === 'teams' && pub.teams && team !== null) {
    const mates = players.filter((p) => p.id !== me && pub.teams![team].ids.includes(p.id)).map((p) => p.name);
    return (
      <Notice icon={<Snack index={TEAMS[team].snack} size={9} />} title={<span style={{ color: TEAMS[team].color }}>{TEAMS[team].name}</span>}>
        Você joga com <b>{mates.join(', ')}</b>
      </Notice>
    );
  }

  if (pub.subPhase === 'end') {
    const mine = drawing ? pub.drawerPoints : (pub.hits[place]?.points ?? 0);
    const rank = pub.scores ? Object.values(pub.scores).filter((v) => v > (pub.scores?.[me] ?? 0)).length + 1 : 0;
    return (
      <Notice anim={mine ? 'woohoo' : drawing ? 'oops' : 'confused'} tone={mine ? 'lime' : 'foam'} title={pub.skipped ? 'Desenho pulado' : mine ? `+${mine}` : drawing ? 'Ninguém acertou' : 'Não foi dessa vez'}>
        {pub.word && <span className="block">Era <b className="text-beer">{pub.word}</b></span>}
        <span className="mt-1 block">
          {pub.teams
            ? <>Chope <b className="text-beer">{pub.teams[0].score}</b> × <b className="text-beer">{pub.teams[1].score}</b> Petisco</>
            : pub.scores && me in pub.scores && <>Você está em <b className="text-beer">{rank}º lugar</b> com <b className="text-beer">{pub.scores[me]}</b></>}
        </span>
      </Notice>
    );
  }

  if (pub.subPhase === 'choosing') {
    if (drawing && priv?.words) {
      return (
        <div className="flex min-h-0 flex-1 flex-col gap-2 px-3 pb-3 pt-2">
          {timer}
          <h1 className="text-center font-display text-4xl leading-none text-beer landscape:text-2xl">O que você desenha?</h1>
          <div className="flex min-h-0 flex-1 flex-col justify-center gap-2 landscape:flex-row landscape:items-stretch">
            {priv.words.map((w, i) => (
              <button key={w.text} type="button" onClick={() => { sfx.tap(); buzz(30); act('choose', { index: i }); }} className="px px-foam press flex max-h-32 min-h-0 flex-1 flex-col items-center justify-center px-3 text-center landscape:max-h-none">
                <span className={`font-display leading-none ${w.text.length > 16 ? 'text-3xl' : 'text-4xl'}`}>{w.text}</span>
                <span className="mt-1 text-base text-ink/75">{w.category}</span>
              </button>
            ))}
          </div>
          <p className="text-center text-base text-lilac">Sem letras, números nem gestos.</p>
        </div>
      );
    }
    const face = players.find((p) => p.id === pub.drawerId)?.avatarId;
    return (
      <Notice icon={face && <Avatar avatarId={face} size={8} />} title={`${pub.drawerName} vai desenhar`}>
        {pub.category ? <>Categoria: <b className="text-beer">{pub.category}</b></> : 'Olho na TV: já já começa.'}
      </Notice>
    );
  }

  // ── The clock is running ──
  if (drawing) {
    return (
      <Pad turn={pub.turn}>
        {timer}
        <div className="flex items-center justify-between gap-2 px-2 pt-1 landscape:flex-wrap">
          <p className={`min-w-0 font-display leading-none text-beer ${(priv?.word ?? '').length > 14 ? 'text-2xl' : 'text-3xl'}`} data-testid="word">{priv?.word}</p>
          <span className="flex shrink-0 items-center gap-1.5 text-base font-semibold" role="status"><Icon name="check" className="text-lime" label="Acertaram" />{pub.hits.length} de {pub.guessers}</span>
        </div>
      </Pad>
    );
  }
  if (got) {
    return (
      <div className="flex min-h-0 flex-1 flex-col px-3 pt-2">
        {timer}
        <Notice icon={<MascotSimple anim="woohoo" size={10} className="landscape:hidden" />} tone="lime" title="Você acertou!">
          <span className="block font-display text-4xl text-beer">+{pub.hits[place]!.points}</span>
          <span className="block">{place + 1}º a acertar: <b>{priv?.word}</b></span>
          <span className="mt-2 block text-lilac">{counts(pub, me) ? 'Não conte para ninguém!' : `Seu time já tem ${pub.counted === 1 ? 'o palpite que conta' : `os ${pub.counted} palpites que contam`}.`}</span>
        </Notice>
      </div>
    );
  }
  return <Guess timer={timer} />;
}

function Guess({ timer }: { timer: React.ReactNode }) {
  const { pub, priv } = useNapkinDraw();
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const short = useShort();
  const input = useRef<HTMLInputElement>(null);
  const last = priv?.lastGuess ?? null;
  const seen = useRef(last?.n ?? 0);
  useEffect(() => {
    if (last && last.n > seen.current) { if (last.close) { sfx.clue(); buzz([30, 30, 30]); } else { sfx.miss(); buzz(40); } }
    seen.current = last?.n ?? 0;
  }, [last]);

  function submit(e: FormEvent) {
    e.preventDefault();
    const guess = text.trim();
    if (!guess || sending) return;
    setSending(true);
    act('guess', { text: guess }, () => { setSending(false); setText(''); input.current?.focus(); });
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2 px-3 pb-3 pt-2">
      {timer}
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 landscape:gap-1">
        {!short && <h1 className="text-center font-display text-3xl leading-none text-cyan landscape:text-2xl">O que {pub.drawerName} desenhou?</h1>}
        <p className="text-lg">Categoria: <b className="text-beer">{pub.category}</b></p>
        <div className={`px px-foam w-full max-w-md px-2 landscape:py-1.5 ${short ? 'py-1.5' : 'py-4'}`}><Mask mask={pub.mask ?? ''} width={16.5} most={2} /></div>
        <p className={`min-h-8 text-center font-semibold ${short ? 'leading-tight' : 'text-lg'}`} role="status">
          {last && (last.close
            ? <span key={last.n} className="inline-block text-beer" style={{ animation: 'hop 0.4s steps(3) 2' }}>Quase! “{last.text}” passou perto</span>
            : <span key={last.n} className="inline-block text-ember" style={{ animation: 'shake 0.12s steps(2) 3' }}>Não é “{last.text}”</span>)}
        </p>
      </div>
      <form onSubmit={submit} className="flex items-stretch gap-1">
        <input ref={input} value={text} onChange={(e) => setText(e.target.value)} maxLength={40} placeholder="Palpite" aria-label="Seu palpite" autoComplete="off" autoCorrect="off" enterKeyHint="send" className="field m-1 min-w-0 px-4 text-xl" />
        <Button type="submit" size="lg" sound="none" disabled={!text.trim() || sending}>Enviar</Button>
      </form>
    </div>
  );
}
