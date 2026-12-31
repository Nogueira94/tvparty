import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import type { GameInfo } from '@tv-party-games/shared';
import { getSocket } from '../../socket.ts';
import { useRoomStore } from '../../stores/room.store.ts';
import { Button } from '../../shared/components/Button.tsx';
import { Logo } from '../../shared/components/Logo.tsx';
import { sfx } from '../../audio/sound.ts';
import { Caneco } from '../components/Caneco.tsx';
import { CanecoStroll } from '../components/CanecoStroll.tsx';
import { GamePicker } from '../components/GamePicker.tsx';
import { cue, LINES, pick } from '../caneco.ts';
import { tvId } from '../../session.ts';

// Shown before there is a room (the server sends the real catalogue when one is created)
const MENU: GameInfo[] = [
  { id: 'quiz-battle', name: 'Quiz Battle', minPlayers: 2, maxPlayers: 20, estimatedMinutes: 5 },
  { id: 'profile', name: 'Perfil', minPlayers: 2, maxPlayers: 16, estimatedMinutes: 15 },
  { id: 'stop', name: 'Stop', minPlayers: 2, maxPlayers: 20, estimatedMinutes: 10 },
  { id: 'code-breaker', name: 'Mega Senha', minPlayers: 1, maxPlayers: 20, estimatedMinutes: 5 },
  { id: 'detective', name: 'Detetive', minPlayers: 3, maxPlayers: 10, estimatedMinutes: 10 },
  { id: 'three-clues', name: '3 Pistas', minPlayers: 4, maxPlayers: 20, estimatedMinutes: 10 },
  { id: 'napkin-draw', name: 'Guardanapo', minPlayers: 3, maxPlayers: 20, estimatedMinutes: 10 },
  { id: 'last-call', name: 'Saideira', minPlayers: 2, maxPlayers: 20, estimatedMinutes: 5 },
  { id: 'order-up', name: 'Sai um Chope!', minPlayers: 2, maxPlayers: 20, estimatedMinutes: 5 },
  { id: 'hot-or-cold', name: 'Tá Quente, Tá Frio', minPlayers: 3, maxPlayers: 20, estimatedMinutes: 10 },
  { id: 'powder-keg', name: 'Barril de Pólvora', minPlayers: 4, maxPlayers: 9, playerCounts: [4, 6, 9], estimatedMinutes: 10 },
  { id: 'sleeping-village', name: 'Aldeia Dorme', minPlayers: 5, maxPlayers: 16, estimatedMinutes: 20 },
].map((g) => ({ ...g, description: '', emoji: '', totalRounds: 1, tags: [] }));

export default function HomeScreen({ step, setStep }: { step: 'title' | 'menu'; setStep: (s: 'title' | 'menu') => void }) {
  const [busy, setBusy] = useState(false);
  const error = useRoomStore((s) => s.error);
  const setError = useRoomStore((s) => s.setError);
  const online = useRoomStore((s) => s.connectionStatus === 'connected');

  useEffect(() => {
    if (step !== 'title') return;
    cue('entrance');
    const hello = setTimeout(() => cue('waving', pick(LINES.welcome), 6000), 1500);
    const idle = setInterval(() => cue(pick(['winking', 'thumbs_up', 'dancing', 'smiling', 'holding_die']) as 'thumbs_up'), 7000);
    return () => { clearTimeout(hello); clearInterval(idle); };
  }, [step]);

  function pickGame(gameId: string) {
    if (busy) return;
    setBusy(true);
    setError(null);
    const socket = getSocket();
    socket.timeout(6000).emit('room:create', { hostName: 'TV', hostAvatarId: 'beer', tvId: tvId() }, (err, res) => {
      if (err || !res.ok) {
        setBusy(false);
        setError(res?.error ?? 'Não consegui abrir a sala. Tente de novo.');
        return;
      }
      socket.emit('host:select-game', { gameId }, () => {});
    });
  }

  if (step === 'title') {
    return (
      <div className="absolute inset-0">
        <div className="absolute left-[9rem] top-[6.5rem] flex w-[60rem] flex-col items-center gap-8">
          <motion.div initial={{ y: '-16rem' }} animate={{ y: 0 }} transition={{ type: 'spring', stiffness: 120, damping: 13 }}>
            <Logo size={9.4} />
          </motion.div>
          <Button primary size="xl" sound="none" onClick={() => { sfx.open(); setStep('menu'); }}>Jogar</Button>
          <p className="text-3xl text-foam">A TV é o palco. Os celulares são os controles.</p>
        </div>
        <div className="absolute bottom-[13rem] right-[9rem]"><Caneco size={34} bubble="above" /></div>
      </div>
    );
  }

  return (
    <div className="absolute inset-0 px-9 pt-7">
      <div className="mb-6 flex h-[4.5rem] items-center gap-6 pr-[16rem]">
        <Button variant="quiet" size="lg" sound="back" onClick={() => setStep('title')}>Voltar</Button>
        <h1 className="font-display text-6xl">O que vai ser hoje?</h1>
      </div>
      <GamePicker games={MENU} onPick={pickGame} busy={busy || !online} />
      <CanecoStroll size={13} bottom={8} />
      {error && <p role="alert" className="absolute bottom-3 left-12 text-3xl font-semibold text-foam">{error}</p>}
      {busy && <p className="absolute bottom-3 left-12 text-3xl font-semibold text-foam">Abrindo a sala…</p>}
    </div>
  );
}
