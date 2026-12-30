import { motion } from 'framer-motion';
import { useQuizGame } from './context.tsx';
import { GameFrame } from '../../tv/components/GameFrame.tsx';
import { DoneBadge } from '../../tv/components/PlayersBar.tsx';
import { Avatar } from '../../shared/components/Avatar.tsx';
import { Icon, OPTION_LETTERS, Snack, snackFor } from '../../shared/pixel/art.tsx';

export default function QuizBattleTV() {
  const { pub, room } = useQuizGame();
  const reveal = pub.revealData;
  const text = pub.question?.text ?? '';

  return (
    <GameFrame
      progress={`Pergunta ${pub.questionIndex + 1} de ${pub.totalQuestions}`}
      timer={{ leftMs: pub.timeLeftMs, totalMs: pub.totalTimeMs }}
      badge={(p) => (pub.answeredIds.includes(p.id) ? <DoneBadge /> : null)}
      lit={(p) => (reveal ? reveal.answers.some((a) => a.playerId === p.id && a.correct) : false)}
    >
      <motion.div key={pub.question?.id} initial={{ y: '-2rem', opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.2 }}
        className={`px px-foam flex items-center justify-center px-10 text-center font-bold leading-tight [--n:0.375rem] ${reveal ? 'h-[8.5rem] text-[2.4rem]' : `h-[12.5rem] ${text.length > 70 ? 'text-5xl' : 'text-6xl'}`}`}>
        {text}
      </motion.div>

      <div className={`mt-4 grid flex-1 gap-3 ${reveal ? 'grid-cols-1' : 'grid-cols-2'}`}>
        {pub.question?.options.map((opt, i) => {
          const right = reveal?.correctIndex === i;
          const who = reveal?.answers.filter((a) => a.optionIndex === i) ?? [];
          return (
            <motion.div key={`${pub.question!.id}-${i}`} initial={reveal ? false : { scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.12 + i * 0.07, duration: 0.15 }}
              className={`px flex min-h-0 items-center gap-5 px-4 text-ink [--n:0.375rem] ${reveal && !right ? '!text-lilac' : ''}`}
              style={{ ['--bg' as string]: reveal && !right ? '#3A1D63' : snackFor(i).color }}
              data-correct={right || undefined}
            >
              <span className={`flex shrink-0 items-center justify-center ${reveal ? `h-[4.6rem] w-[4.6rem] ${right ? 'bg-foam' : 'bg-ink/30 opacity-60'}` : 'h-[7.5rem] w-[7.5rem] bg-foam'}`}>
                <Snack index={i} size={reveal ? 3.8 : 6} />
              </span>
              <span className={`font-display ${reveal ? 'text-4xl' : 'text-6xl'}`}>{OPTION_LETTERS[i]}</span>
              <span className={`min-w-0 flex-1 font-bold leading-tight ${reveal ? 'text-3xl' : opt.length > 22 ? 'text-4xl' : 'text-5xl'}`}>{opt}</span>
              {who.length > 0 && (
                <span className="flex shrink-0 justify-end">
                  {who.slice(0, 7).map((a) => {
                    const p = room?.players.find((x) => x.id === a.playerId);
                    return p ? <Avatar key={a.playerId} avatarId={p.avatarId} size={3.4} className={who.length > 4 ? '-ml-1.5' : ''} /> : null;
                  })}
                  {who.length > 7 && <span className="ml-2 self-center text-2xl font-bold">+{who.length - 7}</span>}
                </span>
              )}
              {right && <Icon name="check" size={3.4} label="Resposta certa" />}
            </motion.div>
          );
        })}
      </div>
    </GameFrame>
  );
}
