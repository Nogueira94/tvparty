import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { useTresPistas } from './context.tsx';
import { getSocket } from '../../socket.ts';
import { useRemaining } from '../../hooks/useRemaining.ts';
import { Avatar } from '../../shared/components/Avatar.tsx';
import { BeerTimer } from '../../shared/components/BeerTimer.tsx';
import { Button } from '../../shared/components/Button.tsx';
import { Chair, Icon, Snack } from '../../shared/pixel/art.tsx';
import { Notice } from '../../mobile/components/Phone.tsx';
import { FADE_MS, TEAMS, worth } from '../../types/tres-pistas.ts';
import { buzz, sfx } from '../../audio/sound.ts';

export default function TresPistasMobile() {
  const { pub, priv, room, myPlayerId } = useTresPistas();
  const me = myPlayerId ?? '';
  const players = room?.players ?? [];
  const nameOf = (id: string | null | undefined) => players.find((p) => p.id === id)?.name ?? '';
  const faceOf = (id: string | null) => players.find((p) => p.id === id)?.avatarId;
  const team = pub.teams?.[1].ids.includes(me) ? 1 : 0;
  const part = priv?.part ?? null;
  const called = pub.subPhase === 'preparar' && (part === 'mestre' || part === 'cadeira');
  const judging = pub.subPhase === 'valendo' && pub.judgeId === me;

  useEffect(() => {
    if (called) { sfx.turn(); buzz([60, 40, 60]); }
  }, [called]);

  // The word number travels along, so a double tap never counts for the next word
  const press = (type: string) => getSocket().emit('game:action', { type, data: { wordNo: pub.wordNo } }, () => {});
  const timer = <div className="flex px-1"><BeerTimer leftMs={pub.timeLeftMs} totalMs={pub.totalTimeMs} compact /></div>;
  const page = (children: ReactNode) => <div className="flex min-h-0 flex-1 flex-col gap-2 px-3 pb-3 pt-2">{timer}{children}</div>;

  if (pub.subPhase === 'times') {
    if (pub.teams) {
      const mates = pub.teams[team].ids.filter((id) => id !== me).map(nameOf);
      return (
        <Notice icon={<Snack index={TEAMS[team].snack} size={9} />} title={<span style={{ color: TEAMS[team].color }}>{TEAMS[team].name}</span>}>
          Você joga com <b>{mates.join(', ')}</b>
        </Notice>
      );
    }
    const at = pub.pairs?.findIndex((p) => p.includes(me)) ?? -1;
    const mine = pub.pairs?.[at];
    if (!mine) return <Notice anim="acenando" title="Duplas sorteadas" />;
    const mate = mine[0] === me ? mine[1] : mine[0];
    return (
      <Notice icon={<Avatar avatarId={faceOf(mate) ?? 'ghost'} size={8} />} tone="beer" title={`Sua dupla: ${nameOf(mate)}`}>
        Vocês jogam na rodada <b>{at + 1}</b>. {mine[0] === me ? 'Você dá as pistas.' : 'Você senta de costas para a TV.'}
      </Notice>
    );
  }

  if (pub.subPhase === 'fim_vez') {
    const pair = me === pub.giverId || me === pub.guesserId;
    const ours = pub.teams ? pub.turnTeam === team : pair;
    const place = pub.scores ? Object.values(pub.scores).filter((v) => v > (pub.scores?.[me] ?? 0)).length + 1 : 0;
    const who = pub.teams && pub.turnTeam !== null ? `${TEAMS[pub.turnTeam].short} fez ${pub.turnPoints}` : `${pub.turnPoints} para ${pub.giverName} e ${pub.guesserName}`;
    return (
      <Notice anim={ours ? (pub.turnPoints ? 'uhul' : 'ops') : 'pensativo'} tone={ours && pub.turnPoints ? 'lima' : 'foam'}
        title={pub.skipped ? 'Rodada pulada' : ours ? (pub.turnPoints ? `+${pub.turnPoints}` : 'Nenhum ponto') : who}>
        {pub.teams
          ? <>Chope <b className="text-beer">{pub.teams[0].score}</b> × <b className="text-beer">{pub.teams[1].score}</b> Petisco</>
          : pub.scores && me in pub.scores && <>Você está em <b className="text-beer">{place}º lugar</b> com <b className="text-beer">{pub.scores[me]}</b></>}
      </Notice>
    );
  }

  const watch = (text: ReactNode) => {
    if (pub.teams && pub.turnTeam !== null) {
      const t = TEAMS[pub.turnTeam];
      return page(<Notice icon={<Snack index={t.snack} size={8} />} title={<span style={{ color: t.color }}>{part === 'time' ? 'Vez do seu time' : `Vez do ${t.name}`}</span>}>{text}</Notice>);
    }
    const next = pub.pairs?.findIndex((p, i) => i > pub.turn && p.includes(me)) ?? -1;
    return page(
      <Notice icon={<span className="flex gap-2">{[pub.giverId, pub.guesserId].map((id) => <Avatar key={id} avatarId={faceOf(id) ?? 'ghost'} size={5.5} />)}</span>} title={`${pub.giverName} e ${pub.guesserName}`}>
        {text}
        {next > 0 && <span className="mt-2 block font-semibold text-beer">{next === pub.turn + 1 ? 'A próxima rodada é sua!' : `Você joga na rodada ${next + 1}`}</span>}
      </Notice>,
    );
  };

  if (pub.subPhase === 'preparar') {
    if (part === 'mestre') {
      const guesser = faceOf(pub.guesserId);
      return page(
        <>
          <h1 className="text-center font-display text-4xl leading-none text-beer landscape:text-2xl">Você dá as pistas</h1>
          <div className="scroll-soft flex min-h-0 flex-1 flex-col items-center justify-center gap-3 overflow-y-auto landscape:flex-row landscape:gap-8">
            <div className="flex flex-col items-center gap-1">
              {guesser && <span className="landscape:hidden"><Avatar avatarId={guesser} size={5} /></span>}
              <p className="text-center text-xl"><b>{pub.guesserName}</b> senta de costas para a TV</p>
              {pub.canSwap && <Button size="sm" variant="quiet" onClick={() => press('swap_guesser')}><Icon name="swap" />Trocar pessoa</Button>}
            </div>
            <ul className="flex flex-col gap-1.5 text-base font-semibold">
              {[`${pub.goal} palavras em ${pub.turnMs / 1000} segundos`, 'Uma palavra por pista', 'Sem gesto nem pedaço dela'].map((r) => (
                <li key={r} className="flex items-center gap-2"><Icon name="check" className="text-lima" />{r}</li>
              ))}
            </ul>
          </div>
          <Button size="xl" variant="go" className="!text-4xl" sound="none" onClick={() => press('begin')}>Começar</Button>
        </>,
      );
    }
    if (part === 'cadeira') return page(<Notice icon={<Chair size={9} />} tone="beer" title="Vá para a cadeira">Sente de costas para a TV e guarde o celular. <b>{pub.giverName}</b> dá as pistas.</Notice>);
    return watch(<><b>{pub.guesserName}</b> vai para a cadeira e <b>{pub.giverName}</b> dá as pistas.</>);
  }

  // ── The clock is running ──
  if (judging) {
    const word = pub.word ?? '';
    return page(
      <>
        {part === 'juiz' && <p className="text-center text-base font-semibold text-beer">O celular de {pub.giverName} caiu: você marca</p>}
        <div className="px px-foam flex items-center justify-between gap-3 px-4 py-3 landscape:py-1">
          <p key={pub.wordNo} className={`min-w-0 font-display leading-none ${word.length > 12 ? 'text-3xl' : 'text-5xl landscape:text-4xl'}`} data-testid="palavra">{word}</p>
          <span className="shrink-0 text-right leading-tight"><Worth wordMs={pub.wordMs} /><span className="text-sm text-ink/75">{pub.right} de {pub.goal}</span></span>
        </div>
        <div className="grid min-h-0 flex-1 grid-rows-[3fr_2fr] gap-1 landscape:grid-cols-[3fr_2fr] landscape:grid-rows-1">
          <button type="button" onClick={() => { sfx.correct(); buzz(40); press('correct'); }} className="px px-lima press flex flex-col items-center justify-center gap-2 font-display text-5xl leading-none">
            <Icon name="check" size={3.5} />CORRETO
          </button>
          <button type="button" disabled={!pub.skipsLeft} onClick={() => { sfx.back(); buzz(20); press('skip'); }}
            className={`px press flex flex-col items-center justify-center gap-1 font-display text-4xl leading-none ${pub.skipsLeft ? 'text-ink [--bg:#FF9A66] [--drop:#A8441C]' : 'text-lilac'}`}>
            <span className="flex items-center gap-3"><Icon name="arrow" size={2.2} />PULAR</span>
            <span className="font-sans text-base font-semibold">{pub.skipsLeft ? `${pub.skipsLeft} pule${pub.skipsLeft > 1 ? 's' : ''}` : 'Acabaram os pules'}</span>
          </button>
        </div>
        <Button size="md" variant="quiet" sound="back" disabled={!pub.canUndo} onClick={() => press('undo')}><Icon name="undo" />Desfazer</Button>
      </>,
    );
  }
  if (part === 'mestre') return page(<Notice anim="pensativo" title="Continue dando pistas">A palavra está na TV. <b>{nameOf(pub.judgeId)}</b> está marcando.</Notice>);
  if (part === 'cadeira') return page(<Notice icon={<Chair size={9} />} tone="beer" title="Escute as pistas">Responda em voz alta. Não vire para a TV!</Notice>);
  return watch('A palavra está na TV. Não vale soprar!');
}

function Worth({ wordMs }: { wordMs: number }) {
  const left = useRemaining(FADE_MS - wordMs);
  return <b className="block font-display text-3xl tabular-nums">{worth(FADE_MS - left)}</b>;
}
