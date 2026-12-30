import type { ReactNode } from 'react';
import type { Player } from '@tv-party-games/shared';
import { useRoomStore } from '../../stores/room.store.ts';
import { BeerTimer } from '../../shared/components/BeerTimer.tsx';
import { GameLogo } from '../../shared/pixel/art.tsx';
import { themeFor } from '../../theme/games.ts';
import { PlayersBar } from './PlayersBar.tsx';
import { Scoreboard } from './Scoreboard.tsx';

export const GAME_COUNTER = 8.5;

interface Props {
  progress: string; // "Pergunta 3 de 10"
  timer?: { leftMs: number; totalMs: number } | null;
  children: ReactNode;
  badge?: (p: Player) => ReactNode;
  lit?: (p: Player) => boolean;
  dim?: (p: Player) => boolean;
  ownBoard?: boolean; // the game shows its own score
}

/**
 * Shared layout of every game on the TV: header with the timer, stage, players at the counter.
 * When the round is over the stage makes room for the scoreboard; the game keeps drawing its own reveal.
 */
export function GameFrame({ progress, timer, children, badge, lit, dim, ownBoard = false }: Props) {
  const room = useRoomStore((s) => s.room);
  const gameId = useRoomStore((s) => s.gameState?.gameId);
  const participants = useRoomStore((s) => s.gameState?.participants);
  const results = useRoomStore((s) => s.phaseResults);
  const players = room?.players.filter((p) => participants?.includes(p.id)) ?? [];

  return (
    <div className="absolute inset-0">
      <header className="absolute inset-x-6 top-5 flex h-14 items-center gap-7 pr-[15.5rem]">
        <div className="flex items-center gap-4">
          {gameId && <GameLogo gameId={gameId} size={4} />}
          <div className="leading-none">
            <div className="font-display text-3xl" style={{ color: themeFor(gameId).color }}>{room?.currentGameName}</div>
            <div className="mt-1 text-2xl text-lilac">{progress}</div>
          </div>
        </div>
        {timer && !results && <BeerTimer leftMs={timer.leftMs} totalMs={timer.totalMs} audible />}
      </header>

      <main className="absolute inset-x-8 top-[6.75rem] flex gap-8" style={{ bottom: `${GAME_COUNTER + 8.5}rem` }}>
        <div className="relative flex min-w-0 flex-1 flex-col">{children}</div>
        {results && !ownBoard && <Scoreboard results={results} />}
      </main>

      <PlayersBar players={players} counter={GAME_COUNTER} max={6} {...(badge && !results ? { badge } : {})} {...(lit ? { lit } : {})} {...(dim ? { dim } : {})} />
    </div>
  );
}
