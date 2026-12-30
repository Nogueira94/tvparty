import { motion } from 'framer-motion';
import type { Player } from '@tv-party-games/shared';
import { useRoomStore } from '../../stores/room.store.ts';
import { webGameRegistry } from '../../games/registry.ts';
import { Button } from '../../shared/components/Button.tsx';
import { Confetti } from '../../shared/components/Confetti.tsx';
import { Cap, Icon } from '../../shared/pixel/art.tsx';
import { getSocket } from '../../socket.ts';
import type { CodeBreakerPublicState } from '../../types/code-breaker.ts';
import { Caneco } from '../components/Caneco.tsx';
import { PlayersBar } from '../components/PlayersBar.tsx';
import { Awards } from '../components/Awards.tsx';
import { Gallery } from '../components/Gallery.tsx';
import { Podium } from '../components/Podium.tsx';

export const PODIUM_COUNTER = 9;

export default function RankingScreen() {
  const over = useRoomStore((s) => s.gameOver)!;
  const { gallery, galleryOpen, setGalleryOpen } = useRoomStore();
  const setPickerOpen = useRoomStore((s) => s.setPickerOpen);
  const { players, gameId, awards } = over;
  const side = over.record !== undefined || !!(over.publicState as { teams?: unknown; mode?: string }).teams || (over.publicState as { mode?: string }).mode === 'rivals';
  const team = gameId === 'code-breaker';
  const won = (players[0]?.score ?? 0) > 0;
  const Final = webGameRegistry[gameId]?.Final;

  function again(openPicker: boolean) {
    setPickerOpen(openPicker);
    getSocket().emit('host:select-game', { gameId }, () => {});
  }

  return (
    <div className="absolute inset-0">
      <div className="absolute inset-0" aria-hidden={galleryOpen}>
      {won && <Confetti />}
      <div className="absolute right-6 top-5 z-10 flex gap-3 pr-[8.5rem]">
        <Button primary size="lg" onClick={() => again(false)}>Jogar de novo</Button>
        <Button variant="quiet" size="lg" onClick={() => again(true)}><Icon name="swap" size={1.5} />Outro jogo</Button>
        {gallery.length > 0 && <Button variant="quiet" size="lg" onClick={() => setGalleryOpen(true)}><Icon name="pencil" size={1.5} />Ver desenhos</Button>}
      </div>

      {Final ? <Final over={over} counter={PODIUM_COUNTER} />
        : team ? <TeamResult won={won} state={over.publicState as CodeBreakerPublicState} players={players} />
        : won ? <Podium players={players} counter={PODIUM_COUNTER} />
        : <h1 className="extrude absolute inset-x-0 top-[22rem] text-center font-display text-8xl">Ninguém fez pontos</h1>}

      {awards && (won || side) && <Awards awards={awards} players={players} column={side} />}

      <div className="absolute right-8" style={{ bottom: `${PODIUM_COUNTER - 1}rem` }}><Caneco size={19} /></div>
      </div>
      {galleryOpen && gallery.length > 0 && <Gallery items={gallery} onClose={() => setGalleryOpen(false)} />}
    </div>
  );
}

function TeamResult({ won, state, players }: { won: boolean; state: CodeBreakerPublicState; players: Player[] }) {
  return (
    <>
      <div className="absolute left-10 top-[10rem] flex w-[88rem] flex-col items-center gap-7">
        <h1 className="extrude font-display text-[7.5rem] leading-none" style={{ color: won ? '#8BE06A' : '#FFF4DC', ['--side' as string]: won ? '#3C7A26' : '#D93A72' }}>
          {won ? 'Cofre aberto!' : 'O cofre ganhou'}
        </h1>
        <div className="px px-foam flex gap-4 p-6 [--n:0.375rem]">
          {state.secretCode?.map((c, i) => (
            <motion.div key={i} initial={{ scale: 0, rotate: -180 }} animate={{ scale: 1, rotate: 0 }} transition={{ delay: 0.4 + i * 0.18 }}><Cap color={c} size={7} /></motion.div>
          ))}
        </div>
        <p className="text-3xl">
          {won ? `Na ${state.currentAttempt}ª tentativa: ${players[0]?.score ?? 0} pontos para cada um` : 'A combinação era esta. Fica para a próxima.'}
        </p>
      </div>
      <PlayersBar players={players} counter={PODIUM_COUNTER} max={7} lit={() => won} />
    </>
  );
}
