import { useEffect } from 'react';
import { useRoomStore } from '../stores/room.store.ts';
import { buzz, sfx } from '../audio/sound.ts';

/** Phones only speak for their owner: your result, your turn. The show stays on the TV. */
export function usePhoneDirector(): void {
  useEffect(() => useRoomStore.subscribe((s, prev) => {
    const me = s.myPlayerId ?? '';
    if (s.countdown === 0 && prev.countdown !== 0) buzz(40);
    if (s.phaseResults && !prev.phaseResults && s.phaseResults.phaseScores[me] !== undefined) {
      const { gameId, phaseScores } = s.phaseResults;
      if (gameId === 'code-breaker' && !phaseScores[me]) return;
      if (gameId === 'last-call' || gameId === 'order-up' || gameId === 'powder-keg') return; // already told, task by task
      if (phaseScores[me]! > 0) { sfx.correct(); buzz([30, 40, 80]); }
      else if (gameId === 'quiz-battle') { sfx.wrong(); buzz(200); }
    }
    if (s.gameOver && !prev.gameOver && s.gameOver.players[0]?.id === me && s.gameOver.players[0].score > 0) buzz([60, 40, 60, 40, 200]);
  }), []);
}
