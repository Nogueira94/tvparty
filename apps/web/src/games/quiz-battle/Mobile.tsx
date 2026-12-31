import { useState } from 'react';
import { useQuizGame } from './context.tsx';
import { getSocket } from '../../socket.ts';
import { BeerTimer } from '../../shared/components/BeerTimer.tsx';
import { Notice } from '../../mobile/components/Phone.tsx';
import { OPTION_LETTERS, Snack, snackFor } from '../../shared/pixel/art.tsx';
import { buzz, sfx } from '../../audio/sound.ts';

export default function QuizBattleMobile() {
  const { pub, priv } = useQuizGame();
  // Show the choice at once; the server's answer confirms it
  const [tapped, setTapped] = useState<number | null>(null);
  const mine = priv?.myAnswer ?? tapped;

  function answer(optionIndex: number) {
    if (mine !== null) return;
    setTapped(optionIndex);
    sfx.sent();
    buzz(30);
    getSocket().emit('game:action', { type: 'answer', data: { optionIndex } }, (res) => { if (!res.ok) setTapped(null); });
  }

  if (mine !== null) {
    return (
      <Notice title="Resposta enviada!" icon={
        <span className="px flex flex-col items-center gap-2 px-7 py-5 text-ink" style={{ ['--bg' as string]: snackFor(mine).color }}>
          <span className="bg-foam p-2"><Snack index={mine} size={5} /></span>
          <span className="max-w-[15rem] text-xl font-bold leading-tight">{OPTION_LETTERS[mine]}. {pub.question?.options[mine]}</span>
        </span>
      }>
        {pub.answeredCount} de {pub.totalPlayers} já responderam
      </Notice>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2 px-3 pb-3 pt-2">
      <div className="flex px-1"><BeerTimer leftMs={pub.timeLeftMs} totalMs={pub.totalTimeMs} compact /></div>
      <p className="px-1 text-center text-lg font-semibold leading-snug">{pub.question?.text}</p>
      <div className="grid min-h-0 flex-1 auto-rows-fr grid-cols-1 gap-1.5 landscape:grid-cols-2">
        {pub.question?.options.map((opt, i) => (
          <button key={i} type="button" onClick={() => answer(i)}
            className="px press flex min-h-0 items-center gap-4 px-3 text-left text-ink" style={{ ['--bg' as string]: snackFor(i).color }}>
            <span className="shrink-0 bg-foam p-1.5"><Snack index={i} size={3.25} /></span>
            <span className="font-display text-3xl">{OPTION_LETTERS[i]}</span>
            <span className={`min-w-0 flex-1 hyphens-auto break-words font-bold leading-tight ${opt.length > 18 ? 'text-lg' : 'text-xl'}`}>{opt}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
