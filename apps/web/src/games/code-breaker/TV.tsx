import { motion } from 'framer-motion';
import { useCodeBreaker } from './context.tsx';
import { Pips } from './Pips.tsx';
import { GAME_COUNTER } from '../../tv/components/GameFrame.tsx';
import { PlayersBar } from '../../tv/components/PlayersBar.tsx';
import { useRoomStore } from '../../stores/room.store.ts';
import { BeerTimer } from '../../shared/components/BeerTimer.tsx';
import { Avatar } from '../../shared/components/Avatar.tsx';
import { Cap, GameLogo, Icon } from '../../shared/pixel/art.tsx';

/** The board is the whole story, so it stays put between attempts instead of cutting to a score screen. */
export default function CodeBreakerTV() {
  const { pub, room } = useCodeBreaker();
  const participants = useRoomStore((s) => s.gameState?.participants);
  const players = room?.players.filter((p) => participants?.includes(p.id)) ?? [];
  const guessing = pub.roundPhase === 'guessing';
  const last = pub.guesses.slice(-1)[0];
  const by = players.find((p) => p.id === last?.submittedBy);
  const prize = (pub.maxAttempts + 1 - pub.currentAttempt) * 100;

  return (
    <div className="absolute inset-0">
      <header className="absolute inset-x-6 top-5 flex h-14 items-center gap-7 pr-[15.5rem]">
        <GameLogo gameId="code-breaker" size={4} />
        <div className="leading-none">
          <div className="font-display text-3xl text-lime">Mega Senha</div>
          <div className="mt-1 text-2xl text-lilac">Tentativa {pub.currentAttempt} de {pub.maxAttempts}</div>
        </div>
        {guessing && <BeerTimer leftMs={pub.timeLeftMs} totalMs={pub.totalTimeMs} audible />}
      </header>

      <div className="absolute inset-x-8 top-[6.75rem] flex gap-8">
        <ol className="px px-night grid w-[74rem] grid-flow-col grid-cols-2 grid-rows-5 gap-x-10 gap-y-2.5 p-5 [--n:0.375rem]" aria-label="Tentativas">
          {Array.from({ length: pub.maxAttempts }, (_, i) => {
            const n = i + 1;
            const g = pub.guesses.find((x) => x.attempt === n);
            const now = n === pub.currentAttempt;
            return (
              <li key={n} className={`flex h-[6.6rem] items-center gap-3 px-3 ${now ? 'bg-grape' : 'bg-plum/60'}`}>
                <span className={`w-10 text-center font-display text-3xl ${now ? 'text-foam' : 'text-lilac'}`}>{n}</span>
                <span className="flex gap-2">
                  {Array.from({ length: 4 }, (_, k) => (
                    <motion.span key={`${k}-${g ? 'on' : 'off'}`} initial={g && now ? { y: '-2rem', opacity: 0 } : false} animate={{ y: 0, opacity: 1 }} transition={{ delay: k * 0.09 }}>
                      <Cap color={g?.guess?.[k] ?? null} size={4.2} />
                    </motion.span>
                  ))}
                </span>
                <span className="flex-1 text-right">
                  {g?.guess && (
                    <motion.span className="inline-block" initial={now ? { opacity: 0 } : false} animate={{ opacity: 1 }} transition={{ delay: 0.6 }}>
                      <Pips exact={g.exact} partial={g.partial} size={2.2} />
                    </motion.span>
                  )}
                  {g && !g.guess && <span className="text-2xl text-ember">sem palpite</span>}
                </span>
              </li>
            );
          })}
        </ol>

        <aside className="flex flex-1 flex-col gap-3">
          <div className="px px-foam flex flex-col items-center gap-3 py-5 [--n:0.375rem]">
            <div className="font-display text-3xl">{pub.secretCode ? 'Era isto' : 'O cofre'}</div>
            <div className="flex gap-2">
              {Array.from({ length: 4 }, (_, i) => pub.secretCode
                ? <Cap key={i} color={pub.secretCode[i]!} size={5} />
                : <span key={i} className="flex h-20 w-20 items-center justify-center bg-ink font-display text-5xl text-beer">?</span>)}
            </div>
            <div className="text-2xl font-semibold">{pub.secretCode ? (pub.won ? 'Vocês abriram!' : 'Fica para a próxima') : `Abrir agora vale ${prize}`}</div>
          </div>

          <div className="px flex flex-col gap-3 p-5 text-2xl">
            <div className="flex items-center gap-4"><Pip kind="exact" />Tampinha certa, no lugar certo</div>
            <div className="flex items-center gap-4"><Pip kind="partial" />Tampinha certa, fora do lugar</div>
          </div>

          {!guessing && by && (
            <div className="flex items-center gap-4 pl-3 text-3xl font-semibold"><Avatar avatarId={by.avatarId} size={4} />Palpite de {by.name}</div>
          )}
          {guessing && <div className="pl-3 text-3xl font-semibold leading-snug">Combinem em voz alta. Só vale o primeiro palpite enviado.</div>}
        </aside>
      </div>

      <PlayersBar players={players} counter={GAME_COUNTER} max={6} lit={(p) => !guessing && p.id === last?.submittedBy} />
    </div>
  );
}

function Pip({ kind }: { kind: 'exact' | 'partial' }) {
  return (
    <span className={`flex h-9 w-9 shrink-0 items-center justify-center text-ink ${kind === 'exact' ? 'bg-lime' : 'bg-beer'}`}>
      <Icon name={kind === 'exact' ? 'check' : 'swap'} size={1.5} />
    </span>
  );
}
