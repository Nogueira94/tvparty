import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import type { Player } from '@tv-party-games/shared';
import { useDetective } from './context.tsx';
import { ROLE_COLOR, ROLE_ICON, Verdict } from './TV.tsx';
import { getSocket } from '../../socket.ts';
import { Avatar } from '../../shared/components/Avatar.tsx';
import { BeerTimer } from '../../shared/components/BeerTimer.tsx';
import { Button } from '../../shared/components/Button.tsx';
import { Icon } from '../../shared/pixel/art.tsx';
import { PeekCard } from '../../mobile/components/PeekCard.tsx';
import { Notice } from '../../mobile/components/Phone.tsx';
import { ROLE_DESCRIPTIONS, ROLE_LABELS } from '../../types/detective.ts';
import type { DetectiveRole, QAEntry } from '../../types/detective.ts';
import { buzz, sfx } from '../../audio/sound.ts';

const IDEAS = ['Foi você?', 'Você está com medo?', 'Alguém aqui está mentindo?', 'Você já desconfia de alguém?', 'Você confia em quem está à sua esquerda?'];

export default function DetectiveMobile() {
  const { pub, priv, room } = useDetective();
  const [question, setQuestion] = useState('');
  const [sending, setSending] = useState(false);
  const [suspect, setSuspect] = useState<Player | null>(null);

  const act = !!priv?.isMyTurnToAct;
  const reply = !!priv?.isMyTurnToAnswer;
  useEffect(() => {
    if (act || reply) { sfx.turn(); buzz([60, 40, 60]); }
  }, [act, reply, pub.subPhase]);

  function send(type: string, data: unknown, done?: () => void) {
    setSending(true);
    getSocket().emit('game:action', { type, data }, (res) => { setSending(false); if (res.ok) done?.(); });
  }

  const role = priv?.myRole ?? null;
  const suspects = room?.players.filter((p) => p.id !== pub.detectiveId) ?? [];
  const timer = <div className="flex px-1"><BeerTimer leftMs={pub.timeLeftMs} totalMs={pub.totalTimeMs} compact /></div>;

  if (pub.subPhase === 'assignment') return <Shell timer={timer}>{role && <RoleCard role={role} />}</Shell>;

  if (pub.subPhase === 'reveal') {
    return (
      <Notice anim={pub.detectiveCorrect ? 'woohoo' : 'laughing'} tone={pub.detectiveCorrect ? 'lime' : 'ember'} title={pub.detectiveCorrect ? 'Culpado pego' : 'O culpado escapou'}>
        {role && <>Seu papel era <b>{ROLE_LABELS[role]}</b></>}
      </Notice>
    );
  }

  if (act && pub.subPhase === 'accusation') {
    return (
      <Shell timer={timer}>
        <Title>Quem foi?</Title>
        {suspect ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-4">
            <Avatar avatarId={suspect.avatarId} size={8} />
            <p className="text-center text-xl">Acusar <b>{suspect.name}</b>? Não dá para voltar atrás.</p>
            <Button size="lg" disabled={sending} sound="none" onClick={() => send('accuse', { accusedId: suspect.id })}>Acusar {suspect.name}</Button>
            <Button size="md" variant="quiet" sound="back" onClick={() => setSuspect(null)}>Escolher outro</Button>
          </div>
        ) : <People list={suspects} log={pub.qaLog} onPick={setSuspect} />}
      </Shell>
    );
  }

  if (act && !pub.currentSuspectId) {
    return (
      <Shell timer={timer}>
        <Title>Quem você interroga?</Title>
        <People list={suspects} log={pub.qaLog} onPick={(p) => send('pick_suspect', { suspectId: p.id })} />
      </Shell>
    );
  }

  if (act) {
    return (
      <Shell timer={timer}>
        <Title>Pergunta para {pub.currentSuspectName}</Title>
        <textarea value={question} onChange={(e) => setQuestion(e.target.value)} maxLength={140} rows={3} placeholder="Algo que dê para responder com sim ou não"
          aria-label="Pergunta" className="field mx-1 resize-none px-4 py-3 text-xl leading-snug" style={{ width: 'auto' }} />
        <Button size="lg" sound="none" disabled={!question.trim() || sending} onClick={() => send('ask_question', { question }, () => setQuestion(''))}>Perguntar</Button>
        <p className="mt-1 px-2 text-sm text-lilac">Sem ideia?</p>
        <div className="scroll-soft flex min-h-0 flex-1 flex-col items-start gap-0.5 overflow-y-auto">
          {IDEAS.map((q) => <button key={q} type="button" onClick={() => { sfx.tap(); setQuestion(q); }} className="px press px-3 py-2 text-left text-base [--n:0.125rem]">{q}</button>)}
        </div>
      </Shell>
    );
  }

  if (reply) {
    return (
      <Shell timer={timer}>
        <Title>{pub.detectiveName} te pergunta</Title>
        <p className={`px px-foam scroll-soft min-h-0 overflow-y-auto break-words px-4 text-center font-bold leading-tight ${(pub.currentQuestion?.length ?? 0) > 60 ? 'py-3 text-lg' : 'py-6 text-2xl'}`}>{pub.currentQuestion}</p>
        {role && <p className="px-3 text-center text-base">{role === 'culprit' ? 'Você é o culpado: pode mentir.' : 'Você é testemunha: diga a verdade.'}</p>}
        <div className="grid min-h-[11rem] flex-1 shrink-0 grid-rows-2 gap-1 landscape:min-h-[6rem] landscape:grid-cols-2 landscape:grid-rows-1">
          <button type="button" disabled={sending} onClick={() => { sfx.sent(); send('answer_question', { answer: 'yes' }); }} className="px px-lime press font-display text-6xl">SIM</button>
          <button type="button" disabled={sending} onClick={() => { sfx.sent(); send('answer_question', { answer: 'no' }); }} className="px press font-display text-6xl text-ink [--bg:#FF6A4D] [--drop:#A8331D]">NÃO</button>
        </div>
      </Shell>
    );
  }

  const doing = pub.subPhase === 'accusation' ? `${pub.detectiveName} vai acusar alguém`
    : pub.subPhase === 'answer' ? `${pub.currentSuspectName} está respondendo`
    : pub.currentSuspectId ? `${pub.detectiveName} está escrevendo a pergunta` : `${pub.detectiveName} está escolhendo quem interrogar`;

  return (
    <Shell timer={timer}>
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-5">
        {role && <RoleCard role={role} small />}
        <p className="px-4 text-center text-xl font-semibold" role="status">{doing}</p>
      </div>
    </Shell>
  );
}

const Shell = ({ timer, children }: { timer: ReactNode; children: ReactNode }) => (
  <div className="flex min-h-0 flex-1 flex-col gap-2.5 px-3 pb-3 pt-2">{timer}{children}</div>
);
const Title = ({ children }: { children: ReactNode }) => <h1 className="px-2 text-center font-display text-3xl leading-tight">{children}</h1>;

function RoleCard({ role, small = false }: { role: DetectiveRole; small?: boolean }) {
  return (
    <PeekCard color={ROLE_COLOR[role]} small={small}>
      <Icon name={ROLE_ICON[role]} size={small ? 4 : 7} />
      <span className={`font-display leading-none ${small ? 'text-3xl' : 'text-5xl'}`}>{ROLE_LABELS[role]}</span>
      <span className={`max-w-[17rem] font-semibold leading-snug ${small ? 'text-base' : 'text-xl'}`}>{ROLE_DESCRIPTIONS[role]}</span>
    </PeekCard>
  );
}

function People({ list, log, onPick }: { list: Player[]; log: QAEntry[]; onPick: (p: Player) => void }) {
  return (
    <div className="scroll-soft flex min-h-0 flex-1 flex-col overflow-y-auto">
      {list.map((p) => (
        <button key={p.id} type="button" onClick={() => { sfx.tap(); onPick(p); }} className="px press flex shrink-0 items-center gap-3 px-3 py-2 text-left">
          <Avatar avatarId={p.avatarId} size={3} connected={p.connected} />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-xl font-bold">{p.name}</span>
            {log.filter((e) => e.suspectId === p.id).map((e, i) => (
              <span key={i} className="mt-1 flex items-center gap-2 text-sm text-lilac"><span className="min-w-0 truncate">{e.question}</span><Verdict answer={e.answer} small /></span>
            ))}
          </span>
        </button>
      ))}
    </div>
  );
}
