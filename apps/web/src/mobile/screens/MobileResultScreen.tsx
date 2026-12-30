import { useRoomStore } from '../../stores/room.store.ts';
import { webGameRegistry } from '../../games/registry.ts';
import { Avatar } from '../../shared/components/Avatar.tsx';
import { Confetti } from '../../shared/components/Confetti.tsx';
import { Icon } from '../../shared/pixel/art.tsx';
import { MascoteSimple } from '../../shared/mascote/Mascote.tsx';
import type { MascoteAnimName } from '../../shared/mascote/Mascote.tsx';
import type { QuizPublicState } from '../../types/quiz.ts';

export default function MobileResultScreen({ final = false }: { final?: boolean }) {
  const results = useRoomStore((s) => s.phaseResults);
  const over = useRoomStore((s) => s.gameOver);
  const myId = useRoomStore((s) => s.myPlayerId) ?? '';

  const players = [...(final ? over?.players : results?.players) ?? []].sort((a, b) => b.score - a.score);
  const me = players.find((p) => p.id === myId);
  if (!me) return null;
  const place = players.filter((p) => p.score > me.score).length + 1;
  const ahead = players.filter((p) => p.score > me.score).slice(-1)[0];
  const delta = results?.phaseScores[myId] ?? 0;
  const gameId = (final ? over : results)?.gameId;

  const earned = final ? over?.awards?.filter((a) => a.ids.includes(myId)) ?? [] : [];

  let title: string, anim: MascoteAnimName, tone = 'text-foam', detail: string | null = null;
  if (final) {
    const team = gameId === 'mega-senha';
    const own = over && gameId ? webGameRegistry[gameId]?.phoneFinal?.(over, myId) : undefined;
    const won = me.score > 0 && place === 1;
    title = own ? own.title : team ? (won ? 'Cofre aberto!' : 'O cofre ganhou') : won ? 'Você ganhou!' : `${place}º lugar`;
    anim = won ? 'segurando_trofeu' : place <= 3 && me.score > 0 ? 'joinha' : 'dancando';
    if (own) detail = own.detail;
    if (won) tone = 'text-beer';
  } else if (gameId === 'quiz-battle') {
    const pub = results!.publicState as QuizPublicState;
    const mine = pub.revealData?.answers.find((a) => a.playerId === myId);
    const right = pub.question?.options[pub.revealData?.correctIndex ?? -1];
    title = mine?.correct ? 'Acertou!' : mine ? 'Errou' : 'Sem resposta';
    tone = mine?.correct ? 'text-lima' : 'text-brasa';
    anim = mine?.correct ? 'uhul' : mine ? 'ops' : 'com_sono';
    if (!mine?.correct && right) detail = `Era ${right}`;
  } else {
    title = delta > 0 ? 'Boa!' : 'Não foi dessa vez';
    tone = delta > 0 ? 'text-lima' : 'text-foam';
    anim = delta > 0 ? 'uhul' : 'confuso';
  }

  return (
    <div className="relative isolate flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center landscape:gap-1">
      {final && place === 1 && me.score > 0 && <div className="absolute inset-0 -z-10"><Confetti count={26} /></div>}
      {earned.length < 2 && <MascoteSimple anim={anim} size={earned.length ? 7 : 10} {...(earned.length ? { className: 'landscape:hidden' } : {})} />}
      <h1 className={`font-display text-5xl leading-none ${tone}`} role="status">{title}</h1>
      {detail && <p className="text-xl font-semibold">{detail}</p>}
      {!final && delta > 0 && <p className="font-display text-4xl text-beer">+{delta}</p>}
      {final && <p className="font-display text-4xl text-beer">{me.score} pontos</p>}
      {earned.length > 0 && <div className="flex flex-col items-center gap-2 landscape:flex-row">{earned.map((a) => (
        <p key={a.title} className="px flex items-center gap-2 px-3 py-1.5 text-left text-ink [--n:0.125rem]" style={{ ['--bg' as string]: '#FFE36B' }}>
          <Icon name="cup" size={1.5} /><span className="leading-tight"><b className="font-display text-2xl font-normal leading-none">{a.title}</b><span className="block text-base leading-tight">{a.detail}</span></span>
        </p>
      ))}</div>}
      {final && me.wins > 0 && earned.length < 2 && <p className="flex items-center gap-2 text-lg text-lilac"><Icon name="cup" />{me.wins} vitória{me.wins > 1 ? 's' : ''} esta noite</p>}
      {!final && (
        <p className="text-lg text-lilac">
          {me.score === 0 ? 'Ainda no zero' : place === 1 ? 'Você está na frente' : `${place}º lugar`}
          {ahead && place > 1 ? `, a ${ahead.score - me.score} de ${ahead.name}` : ''}
        </p>
      )}
      {final && place > 1 && players[0] && gameId !== 'mega-senha' && !detail && (
        <p className="flex items-center gap-2 text-lg"><Avatar avatarId={players[0].avatarId} size={2.5} />{players[0].name} levou a taça</p>
      )}
    </div>
  );
}
