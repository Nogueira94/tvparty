import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { useProfile } from './context.tsx';
import { getSocket } from '../../socket.ts';
import { BeerTimer } from '../../shared/components/BeerTimer.tsx';
import { Button } from '../../shared/components/Button.tsx';
import { Notice } from '../../mobile/components/Phone.tsx';
import { CATEGORY_LABELS } from '../../types/profile.ts';
import { buzz, sfx } from '../../audio/sound.ts';

export default function ProfileMobile() {
  const { pub, priv, myPlayerId } = useProfile();
  const [guess, setGuess] = useState('');
  const [sending, setSending] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const wrong = priv?.wrongCount ?? 0;
  const seen = useRef(wrong);
  useEffect(() => {
    if (wrong > seen.current) { sfx.wrong(); buzz([40, 60, 40]); }
    seen.current = wrong;
  }, [wrong]);

  if (pub.subPhase === 'round_over') {
    const me = pub.roundWinnerId === myPlayerId;
    return (
      <Notice anim={me ? 'woohoo' : pub.roundWinnerId ? 'surprised' : 'sad'} tone={me ? 'lime' : 'foam'}
        title={me ? 'Você acertou!' : pub.roundWinnerId ? `${pub.roundWinnerName} acertou` : 'Ninguém acertou'}>
        Era <b className="text-beer">{pub.roundAnswer}</b>
      </Notice>
    );
  }

  const usedClue = pub.guessMode === 'one_per_tip' && !!priv?.hasGuessedThisTip;
  const usedAll = pub.guessMode === 'limited' && priv?.guessesRemaining === 0;
  const blocked = usedClue || usedAll;

  function submit(e: FormEvent) {
    e.preventDefault();
    const text = guess.trim();
    if (!text || sending || blocked) return;
    setSending(true);
    getSocket().emit('game:action', { type: 'submit_guess', data: { guess: text } }, () => {
      setSending(false);
      setGuess('');
      input.current?.focus();
    });
  }

  const clues = pub.revealedClues.map((text, i) => ({ text, n: i + 1 })).reverse();

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2 px-3 pb-3 pt-2">
      <div className="flex px-1"><BeerTimer leftMs={pub.clueTimeLeftMs} totalMs={pub.clueDurationMs} compact /></div>
      <div className="flex items-baseline justify-between px-2">
        <span className="font-display text-2xl text-cyan">Que {CATEGORY_LABELS[pub.category].toLowerCase()}?</span>
        <span className="text-sm text-lilac">vale <b className="font-display text-xl text-beer">{(20 - pub.currentClueIndex) * 100}</b></span>
      </div>

      <ol className="scroll-soft min-h-0 flex-1 overflow-y-auto" aria-label="Dicas" aria-live="polite">
        {clues.map((c, i) => (
          <li key={c.n} className={i === 0 ? 'px px-foam mb-3 flex items-center gap-3 px-3 py-3 text-xl font-bold leading-snug' : 'flex gap-3 px-3 py-1.5 text-base leading-snug text-foam'}>
            <span className={`font-display ${i === 0 ? 'text-4xl text-[#1B7F96]' : 'w-6 shrink-0 text-right text-cyan'}`}>{c.n}</span>{c.text}
          </li>
        ))}
      </ol>

      <form onSubmit={submit} className="flex flex-col gap-1">
        <p className="min-h-6 px-2 text-center text-base font-semibold" role="status">
          {usedClue ? <span className="text-beer">Você já usou o palpite desta dica. Espere a próxima.</span>
            : usedAll ? <span className="text-ember">Acabaram seus palpites nesta rodada.</span>
            : priv?.lastWrongGuess ? <span key={wrong} className="inline-block text-ember" style={{ animation: 'shake 0.12s steps(2) 3' }}>Não é “{priv.lastWrongGuess}”</span>
            : pub.guessMode === 'limited' ? <span className="text-lilac">Restam {priv?.guessesRemaining ?? pub.guessLimit} palpites</span> : null}
        </p>
        <div className="flex items-stretch gap-1">
          <input ref={input} value={guess} onChange={(e) => setGuess(e.target.value)} disabled={blocked} maxLength={60} placeholder="Palpite"
            aria-label="Seu palpite" autoComplete="off" autoCorrect="off" enterKeyHint="send" className="field m-1 min-w-0 px-4 text-xl disabled:opacity-40" />
          <Button type="submit" size="lg" sound="none" disabled={!guess.trim() || sending || blocked}>Enviar</Button>
        </div>
      </form>
    </div>
  );
}
