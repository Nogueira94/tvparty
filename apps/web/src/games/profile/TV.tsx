import { motion } from 'framer-motion';
import { useProfile } from './context.tsx';
import { GameFrame } from '../../tv/components/GameFrame.tsx';
import { Avatar } from '../../shared/components/Avatar.tsx';
import { Icon } from '../../shared/pixel/art.tsx';
import { CATEGORY_LABELS } from '../../types/profile.ts';

const OLD_CLUES = 5;

export default function ProfileTV() {
  const { pub, room } = useProfile();
  const over = pub.subPhase === 'round_over';
  const points = (20 - pub.currentClueIndex) * 100;
  const winner = room?.players.find((p) => p.id === pub.roundWinnerId);
  const old = pub.revealedClues.map((text, i) => ({ text, n: i + 1 })).slice(0, -1).reverse();

  return (
    <GameFrame
      progress={`Perfil ${pub.subjectIndex + 1} de ${pub.totalSubjects}`}
      timer={over ? null : { leftMs: pub.clueTimeLeftMs, totalMs: pub.clueDurationMs }}
      lit={(p) => p.id === pub.roundWinnerId}
      badge={(p) => {
        const n = pub.attempts[p.id] ?? 0;
        return n > 0 && !over
          ? <motion.span key={n} initial={{ scale: 1.6 }} animate={{ scale: 1 }} className="px px-foam px-2 font-display text-xl leading-tight [--n:0.125rem]">{n}×</motion.span>
          : null;
      }}
    >
      {over ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-6">
          <motion.div initial={{ scale: 0.5, rotate: -4 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 14 }}
            className="px px-foam max-w-full px-14 py-8 text-center [--n:0.5rem]">
            <div className="text-3xl text-ink/75">Era…</div>
            <div className="font-display text-[5.6rem] leading-none">{pub.roundAnswer}</div>
          </motion.div>
          {winner ? (
            <div className="flex items-center gap-4 text-4xl font-bold">
              <Avatar avatarId={winner.avatarId} size={6} />
              <span><span className="text-lime">{winner.name}</span> acertou na {(pub.roundWinnerClueIndex ?? 0) + 1}ª dica</span>
            </div>
          ) : <div className="text-4xl font-bold text-ember">Ninguém acertou</div>}
        </div>
      ) : (
        <>
          <div className="flex gap-4">
            <motion.div key={`${pub.subjectIndex}-${pub.currentClueIndex}`} initial={{ y: '-3rem', rotate: -2 }} animate={{ y: 0, rotate: 0 }} transition={{ type: 'spring', stiffness: 420, damping: 19 }}
              className={`px px-foam flex flex-1 items-center gap-9 px-9 [--n:0.375rem] ${old.length ? 'h-[16.5rem]' : 'h-[28rem]'}`}>
              <span className="font-display text-[9rem] leading-none text-[#1B7F96]" aria-label={`Dica ${pub.currentClueIndex + 1}`}>{pub.currentClueIndex + 1}</span>
              <span className={`font-bold leading-tight ${(pub.revealedClues.slice(-1)[0]?.length ?? 0) > 60 ? 'text-5xl' : 'text-[3.6rem]'}`}>{pub.revealedClues.slice(-1)[0]}</span>
            </motion.div>
            <div className="flex w-[20rem] flex-col">
              <div className="px flex flex-1 flex-col items-center justify-center [--bg:#4FD8E6] text-ink">
                <div className="text-2xl font-semibold">Que</div>
                <div className="font-display text-5xl leading-none">{CATEGORY_LABELS[pub.category]}?</div>
              </div>
              <div className="px px-night flex flex-1 flex-col items-center justify-center">
                <div className="text-2xl text-lilac">Vale agora</div>
                <motion.div key={points} initial={{ scale: 1.4 }} animate={{ scale: 1 }} className="font-display text-6xl leading-none text-beer">{points}</motion.div>
              </div>
            </div>
          </div>

          <ol className="ml-2 mt-4 flex flex-col gap-1.5">
            {old.slice(0, OLD_CLUES).map((c) => (
              <li key={c.n} className="flex items-baseline gap-4 text-3xl leading-snug text-foam">
                <span className="w-12 text-right font-display text-cyan">{c.n}</span>{c.text}
              </li>
            ))}
            {old.length > OLD_CLUES && (
              <li className="ml-16 flex items-center gap-3 text-2xl text-lilac"><Icon name="phone" size={1.5} />As outras {old.length - OLD_CLUES} estão no celular</li>
            )}
          </ol>
        </>
      )}
    </GameFrame>
  );
}
