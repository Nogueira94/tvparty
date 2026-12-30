import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useRoomStore } from '../stores/room.store.ts';
import { getSocket } from '../socket.ts';
import { leaveRoom } from '../session.ts';
import { useBack } from '../hooks/useBack.ts';
import { useSpatialNav } from '../hooks/useSpatialNav.ts';
import { useDirector } from './useDirector.ts';
import { BarScene } from './components/BarScene.tsx';
import { GAME_COUNTER } from './components/GameFrame.tsx';
import { Button } from '../shared/components/Button.tsx';
import { ConnectionBanner } from '../shared/components/ConnectionBanner.tsx';
import { SoundControls } from '../shared/components/SoundControls.tsx';
import { Icon } from '../shared/pixel/art.tsx';
import HomeScreen from './screens/HomeScreen.tsx';
import LobbyScreen, { LOBBY_COUNTER } from './screens/LobbyScreen.tsx';
import CountdownScreen from './screens/CountdownScreen.tsx';
import GameScreen from './screens/GameScreen.tsx';
import RankingScreen, { PODIUM_COUNTER } from './screens/RankingScreen.tsx';

export default function TVApp() {
  const room = useRoomStore((s) => s.room);
  const over = useRoomStore((s) => s.gameOver);
  const playing = useRoomStore((s) => s.gameState !== null);
  const restoring = useRoomStore((s) => s.restoring);
  const [step, setStep] = useState<'title' | 'menu'>('title');
  const { confirm, setConfirm, pickerOpen, setPickerOpen, galleryOpen, setGalleryOpen } = useRoomStore();

  useSpatialNav();
  useDirector();

  useEffect(() => {
    document.documentElement.classList.add('tv');
    return () => document.documentElement.classList.remove('tv');
  }, []);

  const phase = room?.phase;
  const inGame = phase === 'countdown' || phase === 'playing' || phase === 'phase_results';
  // The game may end while the question is on screen
  useEffect(() => { setConfirm(null); }, [inGame, !room, setConfirm]);

  useBack(() => {
    if (confirm) setConfirm(null);
    else if (room && pickerOpen) setPickerOpen(false);
    else if (inGame) setConfirm('game');
    else if (over && galleryOpen) setGalleryOpen(false);
    else if (over && room?.currentGameId) getSocket().emit('host:select-game', { gameId: room.currentGameId }, () => {});
    else if (room) setConfirm('room');
    else if (step === 'menu') setStep('title');
    else return false;
    return true;
  });

  const view = restoring ? { key: 'restoring', counter: 11, el: null }
    : !room ? { key: `home-${step}`, counter: step === 'title' ? 14 : 9, el: <HomeScreen step={step} setStep={setStep} /> }
    : over ? { key: 'over', counter: PODIUM_COUNTER, el: <RankingScreen /> }
    : phase === 'countdown' ? { key: 'countdown', counter: 9, el: <CountdownScreen /> }
    : inGame && playing ? { key: 'game', counter: GAME_COUNTER, el: <GameScreen /> }
    : { key: 'lobby', counter: LOBBY_COUNTER, el: <LobbyScreen /> };

  return (
    <BarScene counter={view.counter}>
      {/* No exit animation: a leaving screen would still react to taps and to the new state */}
      <motion.div key={view.key} className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.16 }}>
        {view.el}
      </motion.div>

      <div className="absolute right-4 top-4 z-20 flex gap-1">
        {inGame && (
          <button type="button" aria-label="Terminar jogo" onClick={() => setConfirm('game')} className="px press flex h-12 w-12 items-center justify-center text-lilac">
            <Icon name="cross" size={1.5} />
          </button>
        )}
        <SoundControls />
      </div>

      {confirm && room && (
        <div data-nav-scope role="dialog" aria-label={confirm === 'game' ? 'Terminar o jogo?' : 'Fechar a sala?'} className="absolute inset-0 z-40 flex items-center justify-center bg-ink/80">
          <div className="px px-foam w-[46rem] p-9 text-center [--n:0.375rem]">
            <h2 className="font-display text-5xl">{confirm === 'game' ? 'Terminar o jogo?' : 'Fechar a sala?'}</h2>
            <p className="mb-6 mt-3 text-2xl">
              {confirm === 'game' ? 'Os pontos deste jogo serão perdidos. A sala continua aberta.' : 'Todo mundo sai e o código para de funcionar.'}
            </p>
            <div className="flex justify-center gap-4">
              <Button key={confirm} primary size="lg" sound="back" onClick={() => setConfirm(null)}>{confirm === 'game' ? 'Continuar jogando' : 'Manter aberta'}</Button>
              {confirm === 'game'
                ? <Button variant="quiet" size="lg" className="text-foam" onClick={() => getSocket().emit('host:cancel-game', () => {})}>Terminar</Button>
                : <Button variant="quiet" size="lg" className="text-foam" onClick={() => { setConfirm(null); leaveRoom(); }}>Fechar sala</Button>}
            </div>
          </div>
        </div>
      )}
      <ConnectionBanner />
    </BarScene>
  );
}
