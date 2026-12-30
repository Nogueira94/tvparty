import { useState } from 'react';
import { useCodeBreaker } from './context.tsx';
import { Pips } from './Pips.tsx';
import { getSocket } from '../../socket.ts';
import { BeerTimer } from '../../shared/components/BeerTimer.tsx';
import { Button } from '../../shared/components/Button.tsx';
import { Notice } from '../../mobile/components/Phone.tsx';
import { Cap, CAP_COUNT, capName } from '../../shared/pixel/art.tsx';
import type { PegCode, PegColor } from '../../types/code-breaker.ts';
import { buzz, sfx } from '../../audio/sound.ts';

export default function CodeBreakerMobile() {
  const { pub, priv, myPlayerId, room } = useCodeBreaker();
  const [code, setCode] = useState<(PegColor | null)[]>([null, null, null, null]);
  const [slot, setSlot] = useState(0);
  const [sending, setSending] = useState(false);

  if (priv?.mySubmission || pub.roundPhase === 'revealing') {
    const last = pub.guesses.slice(-1)[0];
    const by = room?.players.find((p) => p.id === last?.submittedBy);
    if (!last?.guess) return <Notice anim="sleepy" title="Acabou o tempo">Ninguém mandou um palpite.</Notice>;
    return (
      <Notice
        tone={pub.won ? 'lime' : 'foam'}
        title={pub.won ? 'Cofre aberto!' : last.submittedBy === myPlayerId ? 'Seu palpite' : `Palpite de ${by?.name ?? 'alguém'}`}
        icon={<span className="flex gap-2">{last.guess.map((c, i) => <Cap key={i} color={c} size={3.75} />)}</span>}
      >
        <span className="flex flex-col items-center gap-3">
          <Pips exact={last.exact} partial={last.partial} size={2} />
          {!pub.won && <span>{last.exact} no lugar, {last.partial} fora do lugar</span>}
        </span>
      </Notice>
    );
  }

  function place(color: PegColor) {
    sfx.tap();
    buzz(12);
    const next = code.map((c, i) => (i === slot ? color : c));
    setCode(next);
    const after = [1, 2, 3].map((d) => (slot + d) % 4).find((i) => next[i] === null);
    if (after !== undefined) setSlot(after);
  }

  function submit() {
    setSending(true);
    sfx.sent();
    buzz(30);
    getSocket().emit('game:action', { type: 'submit_guess', data: { guess: code as PegCode } }, () => setSending(false));
  }

  const full = code.every((c) => c !== null);
  const history = pub.guesses.filter((g) => g.guess).slice().reverse();

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 px-3 pb-3 pt-2">
      <div className="flex px-1"><BeerTimer leftMs={pub.timeLeftMs} totalMs={pub.totalTimeMs} compact /></div>

      <ol className="scroll-soft min-h-0 flex-1 overflow-y-auto px-1 landscape:hidden" aria-label="Palpites anteriores">
        {history.length === 0 && <li className="flex h-full items-center justify-center px-6 text-center text-lg leading-snug">Conversem entre vocês. Só vale o primeiro palpite enviado.</li>}
        {history.map((g) => (
          <li key={g.attempt} className="mb-1 flex items-center gap-2 bg-plum px-3 py-1.5">
            <span className="w-6 font-display text-xl text-lilac">{g.attempt}</span>
            {g.guess!.map((c, i) => <Cap key={i} color={c} size={2} />)}
            <span className="flex-1 text-right"><Pips exact={g.exact} partial={g.partial} size={1.3} /></span>
          </li>
        ))}
      </ol>

      <div className="flex justify-center gap-1 landscape:gap-3" role="group" aria-label="Seu palpite">
        {code.map((c, i) => (
          <button key={i} type="button" onClick={() => { sfx.tap(); setSlot(i); }} aria-pressed={i === slot} aria-label={`Lugar ${i + 1}: ${c === null ? 'vazio' : capName(c)}`}
            className={`p-1 ${i === slot ? 'bg-grape shadow-[0_0_0_0.1875rem_#FFB51F]' : 'bg-plum'}`}>
            <Cap color={c} size={3.75} />
          </button>
        ))}
      </div>

      <div className="grid grid-cols-3 gap-1 landscape:grid-cols-6" role="group" aria-label="Tampinhas">
        {Array.from({ length: CAP_COUNT }, (_, i) => (
          <button key={i} type="button" onClick={() => place(i as PegColor)} className="px press flex flex-col items-center gap-0.5 py-1.5 [--n:0.1875rem]">
            <Cap color={i} size={3.25} /><span className="text-sm">{capName(i)}</span>
          </button>
        ))}
      </div>
      <Button size="lg" variant="go" sound="none" disabled={!full || sending} onClick={submit}>Tentar abrir</Button>
    </div>
  );
}
