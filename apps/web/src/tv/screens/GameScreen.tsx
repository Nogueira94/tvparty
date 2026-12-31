import { useEffect, useState } from 'react';
import { useRoomStore } from '../../stores/room.store.ts';
import { webGameRegistry } from '../../games/registry.ts';
import { Button } from '../../shared/components/Button.tsx';
import { Icon } from '../../shared/pixel/art.tsx';
import { getSocket } from '../../socket.ts';
import { Caneco } from '../components/Caneco.tsx';
import { GAME_COUNTER } from '../components/GameFrame.tsx';

/** Seconds before the TV moves on by itself; long enough to read, short enough to keep the pace. */
const AUTO_NEXT: Record<string, number> = { 'quiz-battle': 10, profile: 10, 'code-breaker': 5, detective: 15, 'three-clues': 8, 'napkin-draw': 9, 'last-call': 6, 'order-up': 4, 'hot-or-cold': 9, 'powder-keg': 9, stop: 7, 'sleeping-village': 20 };

export default function GameScreen() {
  const gameState = useRoomStore((s) => s.gameState);
  const results = useRoomStore((s) => s.phaseResults);
  const entry = gameState ? webGameRegistry[gameState.gameId] : undefined;
  if (!gameState || !entry) return null;

  return (
    <>
      <entry.TV />
      <div className="absolute right-5" style={{ bottom: `${GAME_COUNTER - 1}rem` }}><Caneco size={14} /></div>
      {results && <NextButton key={results.round} seconds={AUTO_NEXT[results.gameId] ?? 10} />}
    </>
  );
}

function NextButton({ seconds }: { seconds: number }) {
  const [left, setLeft] = useState(seconds);
  const [held, setHeld] = useState(false);

  useEffect(() => {
    if (held) return;
    if (left <= 0) { next(); return; }
    const id = setTimeout(() => setLeft((n) => n - 1), 1000);
    return () => clearTimeout(id);
  }, [left, held]);

  function next() { getSocket().emit('host:next', () => {}); }

  return (
    <div className="absolute bottom-3 right-5 z-10 flex flex-row-reverse items-center gap-3">
      <Button primary size="lg" onClick={next}>Próxima<Icon name="arrow" size={1.6} /></Button>
      <button type="button" onClick={() => setHeld((h) => !h)} className="px press px-3 py-2 text-xl font-semibold leading-none">
        {held ? 'Avançar direto' : `Esperar (${left})`}
      </button>
    </div>
  );
}
