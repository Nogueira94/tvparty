import { useState } from 'react';
import { motion } from 'framer-motion';
import { useRoomStore } from '../stores/room.store.ts';
import { webGameRegistry } from '../games/registry.ts';
import { leaveRoom } from '../session.ts';
import { comeBack } from '../hooks/useSocketSetup.ts';
import { Avatar } from '../shared/components/Avatar.tsx';
import { Button } from '../shared/components/Button.tsx';
import { ConnectionBanner } from '../shared/components/ConnectionBanner.tsx';
import { SoundControls } from '../shared/components/SoundControls.tsx';
import { Icon } from '../shared/pixel/art.tsx';
import { usePhoneDirector } from './usePhoneDirector.ts';
import { Notice } from './components/Phone.tsx';
import JoinScreen from './screens/JoinScreen.tsx';
import WaitingScreen from './screens/WaitingScreen.tsx';
import MobileResultScreen from './screens/MobileResultScreen.tsx';

export default function MobileApp() {
  const room = useRoomStore((s) => s.room);
  const myId = useRoomStore((s) => s.myPlayerId);
  const gameState = useRoomStore((s) => s.gameState);
  const results = useRoomStore((s) => s.phaseResults);
  const over = useRoomStore((s) => s.gameOver);
  const restoring = useRoomStore((s) => s.restoring);
  const moved = useRoomStore((s) => s.moved);
  const countdown = useRoomStore((s) => s.countdown);
  const [askLeave, setAskLeave] = useState(false);
  usePhoneDirector();

  const me = room?.players.find((p) => p.id === myId);

  const view = (() => {
    if (restoring) return { key: 'restoring', el: <Notice anim="running" title="Voltando para a sala…" /> };
    if (moved) {
      return { key: 'moved', el: (
        <Notice anim="pointing" title="Você está em outra aba">
          <p className="mb-5">O jogo continua lá. Cada celular vale por uma pessoa.</p>
          <Button size="lg" onClick={comeBack}>Jogar nesta aba</Button>
        </Notice>
      ) };
    }
    if (!room || !me) return { key: 'join', el: <JoinScreen /> };
    if (over) {
      return over.players.some((p) => p.id === me.id)
        ? { key: 'over', el: <MobileResultScreen final /> }
        : { key: 'waiting', el: <WaitingScreen /> };
    }
    if (room.phase === 'countdown') return { key: 'countdown', el: <Notice anim="excited" title={countdown === 0 ? 'Valendo!' : 'Prepare-se'} tone="beer">Olho na TV, dedo no celular.</Notice> };
    if (gameState && (room.phase === 'playing' || results)) {
      if (!gameState.participants.includes(me.id)) {
        return { key: 'watching', el: <Notice anim="waving" title="Você chegou no meio">Este jogo já começou. Você entra no próximo!</Notice> };
      }
      const game = webGameRegistry[gameState.gameId];
      if (results && !game?.ownResult) return { key: `results-${results.round}`, el: <MobileResultScreen /> };
      if (game) return { key: `game-${gameState.round}`, el: <game.Mobile /> };
    }
    return { key: 'waiting', el: <WaitingScreen /> };
  })();

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-night" style={{ paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)' }}>
      {me && !moved && (
        <header className="flex h-14 shrink-0 items-center gap-2 bg-ink px-3">
          <Avatar avatarId={me.avatarId} size={2.5} />
          <span className="min-w-0 flex-1 truncate text-lg font-bold">{me.name}</span>
          <span className="font-display text-2xl text-beer" aria-label={`${me.score} pontos`}>{me.score}</span>
          <SoundControls phone />
          <button type="button" aria-label="Sair da sala" onClick={() => setAskLeave(true)} className="px press flex h-9 w-9 items-center justify-center text-lilac [--n:0.125rem]"><Icon name="door" size={1.25} /></button>
        </header>
      )}
      {me && !moved && room && !room.hostConnected && <p role="alert" className="shrink-0 bg-beer px-4 py-2 text-center text-base font-bold text-ink">A TV perdeu a conexão. Não saia, ela já volta.</p>}

      {/* No exit animation: a leaving screen would still react to taps and to the new state */}
        <motion.div key={view.key} className="flex min-h-0 flex-1 flex-col" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.12 }}>
          {view.el}
        </motion.div>

      {askLeave && me && (
        <div role="dialog" aria-label="Sair da sala?" className="absolute inset-0 z-40 flex items-center justify-center bg-ink/80 p-5">
          <div className="px px-foam w-full max-w-sm p-6 text-center">
            <h2 className="mb-5 font-display text-3xl">Sair da sala?</h2>
            <div className="flex flex-col gap-1">
              <Button size="lg" sound="back" onClick={() => setAskLeave(false)}>Ficar</Button>
              <Button size="lg" variant="quiet" className="text-foam" onClick={() => { setAskLeave(false); leaveRoom(); }}>Sair</Button>
            </div>
          </div>
        </div>
      )}
      <ConnectionBanner />
    </div>
  );
}
