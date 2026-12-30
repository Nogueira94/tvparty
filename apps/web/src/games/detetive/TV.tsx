import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { useDetetive } from './context.tsx';
import { GameFrame } from '../../tv/components/GameFrame.tsx';
import { Avatar } from '../../shared/components/Avatar.tsx';
import { Icon } from '../../shared/pixel/art.tsx';
import type { IconName } from '../../shared/pixel/art.tsx';
import { ROLE_LABELS } from '../../types/detetive.ts';
import type { DetetiveRole, QAEntry } from '../../types/detetive.ts';

export const ROLE_ICON: Record<DetetiveRole, IconName> = { detetive: 'search', culpado: 'skull', testemunha: 'eye' };
export const ROLE_COLOR: Record<DetetiveRole, string> = { detetive: '#4FD8E6', culpado: '#FF6A4D', testemunha: '#F0DDB8' };

export default function DetetiveTV() {
  const { pub, room } = useDetetive();
  const face = (id: string | null) => room?.players.find((p) => p.id === id)?.avatarId ?? 'ghost';
  const asked = pub.totalRounds - pub.roundsLeft;
  const progress = pub.subPhase === 'atribuicao' ? 'Papéis secretos'
    : pub.subPhase === 'acusacao' ? 'Acusação'
    : pub.subPhase === 'revelacao' ? 'Veredito'
    : `Pergunta ${Math.min(pub.totalRounds, asked + 1)} de ${pub.totalRounds}`;

  return (
    <GameFrame
      progress={progress}
      timer={pub.subPhase === 'revelacao' ? null : { leftMs: pub.timeLeftMs, totalMs: pub.totalTimeMs }}
      lit={(p) => p.id === (pub.subPhase === 'revelacao' ? pub.accusedId : pub.currentSuspectId)}
      badge={(p) => (p.id === pub.detetiveId && pub.subPhase !== 'atribuicao'
        ? <span className="px flex p-1 text-ink [--bg:#4FD8E6] [--n:0.125rem]"><Icon name="search" size={1.4} label="Detetive" /></span> : null)}
    >
      {pub.subPhase === 'atribuicao' && (
        <Center>
          <h2 className="extrude font-display text-[6.5rem] leading-none" style={{ ['--side' as string]: '#D93A72' }}>Alguém é culpado</h2>
          <p className="max-w-[64rem] text-center text-4xl leading-snug">Veja seu papel no celular e não mostre para ninguém. O detetive vai fazer perguntas de sim ou não.</p>
          <div className="flex gap-10 text-3xl font-semibold">
            <Role role="detetive">1 detetive</Role><Role role="culpado">1 culpado</Role>
            <Role role="testemunha">{Math.max(1, pub.totalRounds - 1)} testemunha{pub.totalRounds > 2 ? 's' : ''}</Role>
          </div>
        </Center>
      )}

      {(pub.subPhase === 'investigacao' || pub.subPhase === 'resposta') && (
        <div className="flex flex-1 gap-8">
          <div className="flex w-[66rem] flex-col justify-center gap-7">
            <div className="flex items-end gap-6">
              <Person name={pub.detetiveName} tag="Detetive" face={<Avatar avatarId={face(pub.detetiveId)} size={9} />} color="#4FD8E6" />
              <Bubble side="left">
                {pub.currentQuestion ? <span className={pub.currentQuestion.length > 70 ? 'text-3xl' : 'text-4xl'}>{pub.currentQuestion}</span>
                  : <span className="text-3xl font-semibold text-ink/75">{pub.currentSuspectId ? 'Está escrevendo a pergunta…' : 'Quem eu interrogo agora?'}</span>}
              </Bubble>
            </div>
            {pub.currentSuspectId && (
              <motion.div initial={{ x: '6rem', opacity: 0 }} animate={{ x: 0, opacity: 1 }} className="flex items-end justify-end gap-6">
                {pub.subPhase === 'resposta' && <Bubble side="right"><span className="font-display text-5xl" style={{ animation: 'blink 1s steps(2) infinite' }}>Sim ou não?</span></Bubble>}
                <Person name={pub.currentSuspectName} tag="Interrogado" face={<Avatar avatarId={face(pub.currentSuspectId)} size={9} />} color="#FFB51F" />
              </motion.div>
            )}
          </div>
          <CaseFile log={pub.qaLog} />
        </div>
      )}

      {pub.subPhase === 'acusacao' && (
        <div className="flex flex-1 gap-8">
          <div className="flex w-[66rem] flex-col items-center justify-center gap-6">
            <Avatar avatarId={face(pub.detetiveId)} size={13} />
            <h2 className="text-center font-display text-6xl leading-tight">{pub.detetiveName} vai apontar o dedo</h2>
            <p className="text-3xl text-lilac">Última chance de defender sua inocência.</p>
          </div>
          <CaseFile log={pub.qaLog} />
        </div>
      )}

      {pub.subPhase === 'revelacao' && (
        <Center>
          <motion.h2 initial={{ scale: 2.2, rotate: -8 }} animate={{ scale: 1, rotate: -2 }} transition={{ type: 'spring', stiffness: 420, damping: 18 }}
            className="px px-6 py-2 font-display text-[5rem] leading-none text-ink [--n:0.375rem]"
            style={{ ['--bg' as string]: pub.detetiveCorrect ? '#8BE06A' : '#FF6A4D' }}>
            {pub.detetiveCorrect ? 'Culpado pego' : 'O culpado escapou'}
          </motion.h2>
          <p className="text-center text-3xl"><b>{pub.detetiveName}</b> acusou <b>{pub.accusedName}</b></p>
          <div className="flex max-w-full flex-wrap justify-center gap-1">
            {pub.revealData?.map((e, i) => (
              <motion.div key={e.playerId} initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ delay: 0.3 + i * 0.08 }}
                className="px flex w-[11.5rem] flex-col items-center gap-1 pb-2 pt-3 text-ink" style={{ ['--bg' as string]: ROLE_COLOR[e.role] }}>
                <Avatar avatarId={face(e.playerId)} size={5} />
                <span className="w-full truncate px-2 text-center text-2xl font-bold">{e.playerName}</span>
                <span className="flex items-center gap-1.5 text-xl font-semibold"><Icon name={ROLE_ICON[e.role]} size={1.3} />{ROLE_LABELS[e.role]}</span>
              </motion.div>
            ))}
          </div>
        </Center>
      )}
    </GameFrame>
  );
}

const Center = ({ children }: { children: ReactNode }) => <div className="flex flex-1 flex-col items-center justify-center gap-6">{children}</div>;

function Role({ role, children }: { role: DetetiveRole; children: ReactNode }) {
  return <span className="flex items-center gap-3" style={{ color: ROLE_COLOR[role] }}><Icon name={ROLE_ICON[role]} size={2.6} />{children}</span>;
}

function Person({ name, tag, face, color }: { name: string | null; tag: string; face: ReactNode; color: string }) {
  return (
    <div className="flex w-[13rem] shrink-0 flex-col items-center">
      {face}
      <span className="mt-1 w-full truncate text-center text-3xl font-bold">{name}</span>
      <span className="text-2xl font-semibold" style={{ color }}>{tag}</span>
    </div>
  );
}

function Bubble({ side, children }: { side: 'left' | 'right'; children: ReactNode }) {
  return (
    <div className="relative mb-12">
      <div className="px px-foam max-w-[46rem] break-words px-8 py-6 font-bold leading-tight [--n:0.375rem]">{children}</div>
      <span className={`absolute bottom-6 h-5 w-5 bg-foam ${side === 'left' ? '-left-1' : '-right-1'}`} />
    </div>
  );
}

function CaseFile({ log }: { log: QAEntry[] }) {
  const shown = log.slice(-4);
  return (
    <section className="px px-foam mb-[5.5rem] flex-1 self-stretch overflow-hidden p-6 [--n:0.375rem]" aria-label="Caderno do caso">
      <h3 className="mb-3 font-display text-3xl">Caderno do caso</h3>
      {shown.length === 0 && <p className="text-2xl text-ink/75">Nenhuma resposta ainda.</p>}
      <ul className="flex flex-col gap-3">
        {shown.map((e, i) => (
          <li key={`${log.length - shown.length + i}`} className="flex items-start gap-4 border-t-4 border-ink/15 pt-3 text-2xl leading-snug">
            <span className="min-w-0 flex-1 break-words"><b>{e.suspectName}</b><br /><span className="line-clamp-2">{e.question}</span></span>
            <Verdict answer={e.answer} />
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Verdict({ answer, small }: { answer: QAEntry['answer']; small?: boolean }) {
  const [text, bg] = answer === 'sim' ? ['SIM', '#8BE06A'] : answer === 'nao' ? ['NÃO', '#FF6A4D'] : ['Não falou', '#C9B3EE'];
  return <span className={`shrink-0 px-2.5 py-1 font-display leading-none text-ink ${small ? 'text-base' : 'text-3xl'}`} style={{ background: bg }}>{text}</span>;
}
