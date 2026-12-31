import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import type { StopCard } from '@tv-party-games/shared';
import { startsWithLetter, STOP_MAX_ACCUSED, STOP_MAX_ANSWER, stopPlain, stopTheme } from '@tv-party-games/shared';
import { namesOf, useStop } from './context.tsx';
import { LetterTile, ThemeTile } from './look.tsx';
import { getSocket } from '../../socket.ts';
import { useRemaining } from '../../hooks/useRemaining.ts';
import { useShort, useWide } from '../../hooks/useShort.ts';
import { useStage } from '../../hooks/useStage.ts';
import { Avatar } from '../../shared/components/Avatar.tsx';
import { BeerTimer } from '../../shared/components/BeerTimer.tsx';
import { Button } from '../../shared/components/Button.tsx';
import { Icon } from '../../shared/pixel/art.tsx';
import { Notice } from '../../mobile/components/Phone.tsx';
import { buzz, sfx } from '../../audio/sound.ts';

const act = (type: string, data: unknown = {}) => getSocket().emit('game:action', { type, data }, () => {});
/** Whatever is typed when the time ends still counts: it leaves a moment before. */
const LAST_CALL_MS = 350;
/** What is being typed goes too, now and then, in case this phone dies. */
const DRAFT_MS = 700;

export default function StopMobile() {
  const { pub, me, players } = useStop();
  const { subPhase, trial } = pub;
  const cried = subPhase === 'accusing' && trial?.byId !== me, asked = subPhase === 'voting' ? trial?.at : undefined;
  useEffect(() => { if (cried) { sfx.turn(); buzz([80, 40, 80]); } }, [cried]);
  useEffect(() => { if (asked !== undefined) { sfx.turn(); buzz([60, 40, 60]); } }, [asked]);

  if (subPhase === 'spin' || subPhase === 'writing') return <Write />;
  if (subPhase === 'review') return <Review />;
  if (subPhase === 'over' || !trial) return <Result />;
  if (subPhase === 'accusing') {
    if (trial.byId === me) return <Accuse />;
    const by = players.find((p) => p.id === trial.byId), aimed = pub.cards?.some((c) => trial.picked.includes(c.id) && c.ids.includes(me));
    return (
      <>
        <Clock />
        <Notice icon={by && <Avatar avatarId={by.avatarId} size={8} />} tone="ember" title={`${by?.name ?? 'Alguém'} gritou TROLLOU!`}>
          {aimed ? <b className="text-beer">A sua resposta está na mira. Defenda-se!</b> : 'Quem trollou? Conversem. As escolhas aparecem na TV.'}
        </Notice>
      </>
    );
  }
  const card = pub.cards?.find((c) => c.id === trial.picked[trial.at]);
  if (!card) return null;
  if (subPhase === 'voting') return <Vote key={trial.at} card={card} />;
  return (
    <Notice anim={card.guilty ? 'laughing' : 'thumbs_up'} tone={card.guilty ? 'ember' : 'lime'} title={card.guilty ? 'TROLLOU!' : 'Não trollou!'}>
      <b>{card.text}</b>: {trial.result?.yes} de {(trial.result?.yes ?? 0) + (trial.result?.no ?? 0)} {trial.result?.yes === 1 ? 'achou' : 'acharam'} que era trollagem.
      {card.ids.includes(me) && <span className="mt-1 block font-semibold text-beer">{card.guilty ? 'Você ficou sem os pontos.' : 'Seus pontos estão salvos.'}</span>}
    </Notice>
  );
}

function Clock() {
  const { pub } = useStop();
  return <div className="flex shrink-0 px-4 pt-2"><BeerTimer leftMs={pub.timeLeftMs} totalMs={pub.totalTimeMs} compact /></div>;
}

// ─── Writing ─────────────────────────────────────────────────────────────────

/** Up already while the letter spins, so the keyboard can be open when it stops. */
function Write() {
  const { pub, priv } = useStop();
  const { letter, theme } = pub, writing = pub.subPhase === 'writing';
  // At the start of a round what the server knows of me may still be from the one before
  const [text, setText] = useState(writing ? (priv?.answer ?? '') : '');
  const [done, setDone] = useState(writing && !!priv?.done);
  const field = useRef<HTMLInputElement>(null), draft = useRef<ReturnType<typeof setTimeout>>(), wasSpinning = useRef(!letter);
  const left = useRemaining(pub.timeLeftMs), late = writing && left < LAST_CALL_MS;
  const wide = useWide(), short = useShort(), tiny = short && wide;
  const fits = letter !== null && startsWithLetter(text, letter, theme);
  // "o" may still become "o abacate"
  const wrong = letter !== null && !fits && !/^(|o|a|os|as|th?e?)$/.test(stopPlain(text));

  useEffect(() => {
    if (!letter || !wasSpinning.current) return;
    wasSpinning.current = false;
    setText('');
    buzz(40);
    field.current?.focus();
  }, [letter]);
  useEffect(() => () => clearTimeout(draft.current), []);
  useEffect(() => { if (late && !done) act('answer', { text, done: false }); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [late]);

  function type(value: string) {
    setText(value);
    clearTimeout(draft.current);
    if (writing) draft.current = setTimeout(() => act('answer', { text: value, done: false }), DRAFT_MS);
  }
  function finish(answer: string) {
    clearTimeout(draft.current);
    setText(answer);
    setDone(true);
    sfx.sent();
    buzz(30);
    act('answer', { text: answer, done: true });
  }
  function change() {
    setDone(false);
    act('answer', { text, done: false });
    setTimeout(() => field.current?.focus());
  }

  const status = (
    <p className={`text-base leading-tight ${short ? 'truncate' : 'min-h-6 text-center'} ${wrong && !done ? 'font-semibold text-ember' : 'text-lilac'}`} role="status">
      {!writing ? 'Toque no campo e prepare os dedos' : done ? `${pub.doneIds.length} de ${Math.max(pub.present, pub.doneIds.length)} ${pub.doneIds.length === 1 ? 'terminou' : 'terminaram'}` : wrong ? `Tem que começar com ${letter}` : `Escreva com a letra ${letter}`}
    </p>
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {writing ? <Clock /> : <div className="h-6 shrink-0 pt-2" />}
      <form onSubmit={(e: FormEvent) => { e.preventDefault(); if (fits && !done) finish(text.trim()); }} className={`flex min-h-0 flex-1 flex-col ${short ? `px-2 pb-1 ${tiny ? '' : 'gap-1'}` : 'gap-2 px-3 pb-3'}`}>
        <div className={`flex min-h-0 flex-1 items-center gap-3 ${short ? 'px-1' : 'justify-center'}`}>
          <LetterTile letter={letter ?? '?'} size={tiny ? 1.75 : short ? 2.5 : 6.5} notch={tiny ? 0.125 : short ? 0.1875 : 0.3} />
          <div className={`min-w-0 ${tiny ? 'flex items-center gap-4' : ''}`}>
            <div className="flex items-center gap-2">{!short && <ThemeTile theme={theme} size={2.4} notch={0.125} />}<h1 className={`font-display leading-[0.95] text-beer ${short ? 'truncate text-2xl' : 'text-3xl'}`}>{stopTheme(theme).name}</h1></div>
            {short ? status : <p className="mt-1.5 text-base leading-tight text-lilac">{stopTheme(theme).hint}</p>}
          </div>
        </div>
        {!short && status}
        {done ? (
          <>
            <p className="px px-foam break-words px-4 py-3 text-center font-display text-3xl leading-none" data-testid="sent">{text || 'Passou esta'}</p>
            <Button size="lg" variant="quiet" sound="back" onClick={change}>Mudar resposta</Button>
          </>
        ) : (
          <div className={`flex flex-col ${tiny ? '!flex-row' : short ? 'gap-1' : 'gap-2'}`}>
            <input ref={field} value={text} onChange={(e) => type(e.target.value)} maxLength={STOP_MAX_ANSWER} placeholder={letter ? `${letter}…` : 'Já já…'} aria-label="Sua resposta" autoComplete="off" autoCorrect="off" autoCapitalize="sentences" spellCheck={false} enterKeyHint="send"  className={`field m-1 !w-auto min-w-0 px-4 ${short ? `py-1.5 text-xl ${wide ? 'flex-1' : ''}` : 'py-3 text-2xl'}`} />
            <div className="flex items-stretch gap-1">
              <Button variant="quiet" size={short ? 'md' : 'lg'} sound="none" disabled={!writing} onClick={() => finish('')}>Passo</Button>
              <Button type="submit" size={short ? 'md' : 'lg'} sound="none" disabled={!writing || !fits} className="min-w-0 flex-1">Pronto</Button>
            </div>
          </div>
        )}
      </form>
    </div>
  );
}

// ─── The answers ─────────────────────────────────────────────────────────────

function Mine() {
  const { pub, me, players } = useStop();
  const card = pub.cards?.find((c) => c.ids.includes(me));
  return (
    <div className="px px-foam flex items-center gap-3 px-3 py-2">
      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 break-words font-display text-2xl leading-none">{card?.text ?? 'Deu branco'}</p>
        <p className="mt-1 truncate text-sm font-semibold text-ink/75">{!card ? 'Fica para a próxima' : card.ids.length === 1 ? 'Só você pensou nisso' : `Igual a ${namesOf(card.ids.filter((id) => id !== me), players)}`}</p>
      </div>
      <span className={`font-display text-4xl leading-none ${card ? 'text-[#A8560A]' : 'text-ink/50'}`}>{card ? `+${card.points}` : '0'}</span>
    </div>
  );
}

function Review() {
  const { pub, priv, me } = useStop();
  const [ready, setReady] = useState(pub.doneIds.includes(me));
  // A thumb that was about to send an answer must not land on these
  const awake = useStage(pub.round, [900], ready) > 0, waiting = Math.max(0, pub.present - pub.doneIds.length);
  if (!pub.cards?.length) return <Notice anim="sleepy" title="Deu branco em todo mundo">{pub.ideas.length > 0 && <>Dava para ser <b>{pub.ideas.join(', ')}</b>.</>}</Notice>;
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <Clock />
      <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-3 pb-3 pt-1">
        <Mine />
        <div className="flex min-h-0 flex-1 flex-col justify-center gap-3 landscape:flex-row landscape:items-stretch">
          {priv?.canAccuse ? (
            <button type="button" disabled={!awake} onClick={() => { sfx.troll(); buzz([80, 40, 160]); act('accuse'); }}
              className="px press flex min-h-[7.5rem] flex-1 flex-col items-center justify-center gap-2 text-ink [--bg:#FF6A4D] [--drop:#A3301C] [--n:0.375rem] disabled:opacity-60 landscape:min-h-[5rem]">
              <span className="flex items-center gap-3 font-display text-5xl leading-none"><Icon name="siren" size={2.6} />TROLLOU</span>
              <span className="px-4 text-center text-base font-semibold leading-tight">Alguém inventou? Chame a mesa</span>
            </button>
          ) : <p className="flex flex-1 items-center justify-center px-4 text-center text-lg text-lilac">Você já teve a sua chance de acusar nesta rodada.</p>}
          {ready ? <p className="flex min-h-[4.5rem] items-center justify-center text-center text-lg font-semibold text-lime landscape:flex-1" role="status">{waiting ? `Tudo certo! Falta${waiting > 1 ? 'm' : ''} ${waiting}` : 'Tudo certo!'}</p>
            : <Button variant="go" disabled={!awake} className="min-h-[4.5rem] !text-4xl landscape:flex-1" onClick={() => { setReady(true); act('next'); }}>PRÓXIMO<Icon name="arrow" size={1.6} /></Button>}
        </div>
      </div>
    </div>
  );
}

function Accuse() {
  const { pub, players } = useStop();
  const picked = pub.trial!.picked, full = picked.length >= STOP_MAX_ACCUSED;
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <Clock />
      <div className="px-4 pb-1 text-center landscape:hidden"><h1 className="font-display text-3xl leading-none text-ember">Quem trollou?</h1><p className="text-base leading-tight text-lilac" role="status">{full ? `No máximo ${STOP_MAX_ACCUSED} por rodada` : 'Conversem e marque uma ou mais'}</p></div>
      <ul className="scroll-soft grid min-h-0 flex-1 auto-rows-min gap-y-1 overflow-y-auto px-2 landscape:grid-cols-2">
        {pub.cards!.map((c) => {
          const on = picked.includes(c.id);
          return (
            <li key={c.id} className="flex min-w-0">
              <button type="button" aria-pressed={on} disabled={!on && full} onClick={() => { sfx.tap(); act('pick', { card: c.id }); }} className={`px press flex min-w-0 flex-1 items-center gap-2 px-3 py-2 text-left [--n:0.1875rem] disabled:opacity-50 ${on ? 'text-ink [--bg:#FF6A4D] [--drop:#A3301C]' : ''}`}>
                <span className="min-w-0 flex-1"><span className="line-clamp-2 break-words font-display text-2xl leading-none">{c.text}</span><span className={`block truncate text-sm font-semibold ${on ? '' : 'text-lilac'}`}>{namesOf(c.ids, players)}</span></span>
                {on && <Icon name="check" size={1.4} />}
              </button>
            </li>
          );
        })}
      </ul>
      <div className="flex items-stretch gap-1 px-3 pb-3 pt-1">
        <Button variant="quiet" size="md" sound="back" className="!px-3" onClick={() => act('withdraw')}>Deixa pra lá</Button>
        <Button size="lg" sound="none" disabled={!picked.length} className="min-w-0 flex-1 !px-3" onClick={() => { sfx.stamp(); buzz(60); act('charge'); }}>Julgar{picked.length ? ` (${picked.length})` : ''}</Button>
      </div>
    </div>
  );
}

function Vote({ card }: { card: StopCard }) {
  const { pub, priv, me, players } = useStop();
  const [mine, setMine] = useState<boolean | null>(priv?.vote ?? null);
  const own = card.ids.includes(me), waiting = Math.max(0, pub.present - pub.trial!.votedIds.length);
  const vote = (guilty: boolean) => { setMine(guilty); sfx.stamp(); buzz(40); act('vote', { guilty }); };
  const look = (on: boolean) => `px press flex min-h-[5rem] flex-1 items-center justify-center gap-3 px-3 font-display text-4xl leading-none text-ink [--n:0.3rem] ${mine !== null && !on ? 'opacity-45' : ''}`;
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <Clock />
      <div className="flex min-h-0 flex-1 flex-col gap-2 px-3 pb-3 pt-1 landscape:flex-row">
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-2 text-center">
          <p className="text-base text-lilac">{stopTheme(pub.theme).name} com {pub.letter}</p>
          <p className={`px px-foam max-w-full break-words px-4 py-3 font-display leading-none ${card.text.length > 16 ? 'text-3xl' : 'text-5xl'}`} data-testid="judged">{card.text}</p>
          <p className="text-lg font-semibold">{own ? 'É a sua. Vai confessar?' : namesOf(card.ids, players)}</p>
        </div>
        <div className="flex flex-col gap-2 landscape:flex-1">
          <button type="button" aria-pressed={mine === true} onClick={() => vote(true)} className={`${look(mine === true)} [--bg:#FF6A4D] [--drop:#A3301C]`}><Icon name="siren" size={1.9} />TROLLOU</button>
          <button type="button" aria-pressed={mine === false} onClick={() => vote(false)} className={`${look(mine === false)} px-lime`}><Icon name="check" size={1.9} />NÃO TROLLOU</button>
        </div>
      </div>
      <p className="min-h-8 pb-2 text-center text-base text-lilac" role="status">{mine === null ? `${pub.trial!.need} ${pub.trial!.need === 1 ? 'voto condena' : 'votos condenam'}` : waiting ? `Voto feito. Falta${waiting > 1 ? 'm' : ''} ${waiting}` : 'Voto feito'}</p>
    </div>
  );
}

function Result() {
  const { pub, me, players } = useStop();
  const card = pub.cards?.find((c) => c.ids.includes(me));
  if (!card) return <Notice anim="sleepy" title="Deu branco">{pub.ideas.length > 0 ? <>Dava para ser <b>{pub.ideas.join(', ')}</b>.</> : 'Na próxima vai!'}</Notice>;
  if (card.guilty) return <Notice anim="laughing" tone="ember" title="Trollou e dançou">A mesa zerou <b>{card.text}</b>.</Notice>;
  const alone = card.ids.length === 1;
  return <Notice anim={alone ? 'woohoo' : 'thumbs_up'} tone="lime" title={`+${card.points}`}>{alone ? <>Só você pensou em <b>{card.text}</b>.</> : <><b>{card.text}</b>: igual a {namesOf(card.ids.filter((id) => id !== me), players)}.</>}</Notice>;
}
