import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import type { Player } from '@tv-party-games/shared';
import { useSleepingVillage } from './context.tsx';
import { getSocket } from '../../socket.ts';
import { Avatar } from '../../shared/components/Avatar.tsx';
import { BeerTimer } from '../../shared/components/BeerTimer.tsx';
import { Button } from '../../shared/components/Button.tsx';
import { Icon } from '../../shared/pixel/art.tsx';
import { RoleSprite } from '../../shared/pixel/village.tsx';
import { Notice } from '../../mobile/components/Phone.tsx';
import { PeekCard } from '../../mobile/components/PeekCard.tsx';
import { ROLES, WINNER_TITLE } from '../../types/sleeping-village.ts';
import type { SleepingVillagePrivateState, SleepingVillageRole } from '../../types/sleeping-village.ts';
import { buzz, sfx } from '../../audio/sound.ts';

const act = (type: string, data: unknown = {}) => getSocket().emit('game:action', { type, data }, () => {});

export default function SleepingVillageMobile() {
  const { pub, priv, room, myPlayerId } = useSleepingVillage();
  const me = myPlayerId ?? '';
  const role = priv?.myRole ?? null;
  const alive = priv?.alive ?? pub.aliveIds.includes(me);
  const done = pub.doneIds.includes(me);
  const hunting = pub.subPhase === 'hunter' && pub.hunterId === me;
  const answering = pub.subPhase === 'spirits' && !alive;
  const [peeked, setPeeked] = useState(false);

  // Every living phone behaves the same at night, so a buzz gives nobody away
  const myTurn = hunting || answering || (alive && (pub.subPhase === 'night' || pub.subPhase === 'voting'));
  useEffect(() => {
    if (myTurn) { sfx.turn(); buzz([60, 40, 60]); }
  }, [myTurn, pub.subPhase]);

  const living = room?.players.filter((p) => p.id !== me && pub.aliveIds.includes(p.id)) ?? [];
  const shell = (children: ReactNode) => (
    <div className="flex min-h-0 flex-1 flex-col gap-2 px-3 pb-3 pt-2"><div className="flex px-1"><BeerTimer leftMs={pub.timeLeftMs} totalMs={pub.totalTimeMs} compact /></div>{children}</div>
  );
  if (!role) return null;

  if (pub.subPhase === 'end') {
    const won = pub.winner === ROLES[role].team;
    return (
      <Notice icon={<RoleSprite role={role} size={9} />} tone={won ? 'lime' : 'ember'} title={won ? 'Você venceu!' : 'Você perdeu'}>
        {pub.winner && WINNER_TITLE[pub.winner]}<br />Seu papel era <b>{ROLES[role].name.toLowerCase()}</b>
      </Notice>
    );
  }

  if (pub.subPhase === 'announcement') {
    const { victim } = pub.news ?? {};
    return victim?.id === me
      ? <Notice icon={<RoleSprite role={role} size={9} />} tone="ember" title={pub.news?.cause === 'vote' ? 'Você saiu' : 'Você morreu'}>Não conte nada a ninguém. Os mortos ainda têm o que fazer.</Notice>
      : <Notice anim={victim ? 'surprised' : 'thumbs_up'} title={victim ? `${victim.name} ${pub.news?.cause === 'vote' ? 'saiu' : 'morreu'}` : 'Ninguém morreu'}>{victim ? <>Era <b>{ROLES[victim.role].name.toLowerCase()}</b></> : 'Olho na TV.'}</Notice>;
  }

  if (hunting) return shell(<Shot people={living} />);
  if (pub.subPhase === 'hunter') return <Notice icon={<RoleSprite role="hunter" size={9} />} title="O último tiro">O caçador está escolhendo. Olho na TV.</Notice>;

  if (!alive) return shell(<Ghost priv={priv!} people={room?.players ?? []} answering={answering} />);

  if (pub.subPhase === 'roles') {
    return shell(
      <>
        <RoleCard role={role} priv={priv!} people={room?.players ?? []} onPeek={() => setPeeked(true)} />
        <Button size="lg" disabled={!peeked || done} onClick={() => act('ready')}>{done ? 'Esperando os outros' : 'Já decorei'}</Button>
      </>,
    );
  }

  if (pub.subPhase === 'spirits') return <Notice icon={<Icon name="moon" size={7} className="text-beer" />} title="Silêncio…">Alguém está falando com os mortos.</Notice>;

  if (pub.subPhase === 'debate') {
    return shell(
      <div className="scroll-soft flex min-h-0 flex-1 flex-col items-center justify-center gap-4 overflow-y-auto landscape:flex-row">
        <RoleCard role={role} priv={priv!} people={room?.players ?? []} small />
        <div className="flex flex-col items-center gap-2">
          <p className="px-4 text-center text-lg font-semibold">Converse com a aldeia. Quando todos estiverem prontos, a votação começa.</p>
          <Button size="lg" disabled={done} onClick={() => act('ready')}>{done ? 'Esperando os outros' : 'Pronto para votar'}</Button>
        </div>
      </div>,
    );
  }

  const voting = pub.subPhase === 'voting';
  const hint = voting ? 'Toque em quem deve sair. Dá para mudar até o fim.'
    : role === 'wolf' ? (priv!.pack.some((id) => pub.aliveIds.includes(id)) ? 'Escolham juntos quem morre hoje.' : 'Escolha quem morre hoje.')
    : role === 'seer' ? (pub.dead.length ? 'Os mortos vão dizer se é lobo.' : 'Ninguém morreu ainda. Escolha quem parece lobo.')
    : 'De quem você desconfia?';
  const pick = (id: string | null) => act(voting ? 'vote' : 'pick', { targetId: id });
  return shell(
    <>
      <h1 className="px-2 text-center font-display text-3xl leading-tight landscape:text-2xl">{voting ? 'Quem sai da aldeia?' : 'Escolha alguém'}</h1>
      <p className="px-2 text-center text-base font-semibold text-lilac" role="status">{hint}</p>
      <People people={living} chosen={priv?.myPick} onPick={pick}
        blocked={(p) => !voting && priv!.pack.includes(p.id)}
        note={(p) => {
          const fans = Object.entries(priv?.packPicks ?? {}).filter(([, t]) => t === p.id);
          if (fans.length) return <span className="flex">{fans.map(([id]) => <Avatar key={id} avatarId={room?.players.find((x) => x.id === id)?.avatarId ?? 'ghost'} size={1.4} />)}</span>;
          return priv!.pack.includes(p.id) ? <RoleSprite role="wolf" size={1.6} /> : null;
        }} />
      {voting && <Button size="md" variant={priv?.myPick === null ? 'primary' : 'quiet'} onClick={() => pick(null)}>Ninguém</Button>}
    </>,
  );
}

function People({ people, chosen, onPick, blocked, note }: {
  people: Player[]; chosen?: string | null | undefined; onPick: (id: string) => void; blocked?: (p: Player) => boolean; note?: (p: Player) => ReactNode;
}) {
  return (
    <div className="scroll-soft grid min-h-0 flex-1 auto-rows-min grid-cols-3 content-start gap-y-1 overflow-y-auto landscape:grid-cols-6" role="group" aria-label="Aldeia">
      {people.map((p) => {
        const on = chosen === p.id;
        return (
          <button key={p.id} type="button" aria-pressed={on} disabled={blocked?.(p) ?? false} onClick={() => { sfx.tap(); onPick(p.id); }}
            className={`px press relative flex min-w-0 flex-col items-center px-1 pb-1.5 pt-2 [--n:0.1875rem] disabled:opacity-50 ${on ? 'px-beer' : ''}`}>
            <Avatar avatarId={p.avatarId} size={people.length > 9 ? 3.25 : 4.5} connected={p.connected} />
            <span className="mt-1 w-full truncate text-center text-base font-bold leading-tight">{p.name}</span>
            <span className="absolute right-0.5 top-0.5">{note?.(p)}</span>
          </button>
        );
      })}
    </div>
  );
}

function RoleCard({ role, priv, people, small = false, onPeek }: { role: SleepingVillageRole; priv: SleepingVillagePrivateState; people: Player[]; small?: boolean; onPeek?: () => void }) {
  const name = (id: string) => people.find((p) => p.id === id)?.name ?? '?';
  return (
    <PeekCard color={ROLES[role].color} small={small} {...(onPeek ? { onPeek } : {})}>
      <RoleSprite role={role} size={small ? 5 : 9} />
      <span className={`font-display leading-none ${small ? 'text-3xl' : 'text-5xl'}`}>{ROLES[role].name}</span>
      {priv.readings.length > 0 ? (
        <ul className="flex flex-col text-base font-semibold leading-snug">
          {priv.readings.slice(-4).map((r, i) => <li key={i}>{r.targetName} é lobo? {r.yes} sim, {r.no} não</li>)}
        </ul>
      ) : <span className={`max-w-[17rem] font-semibold leading-snug ${small ? 'text-base' : 'text-xl'}`}>{ROLES[role].what}</span>}
      {priv.pack.length > 0 && <span className="text-base font-semibold">Seu bando: {priv.pack.map(name).join(' e ')}</span>}
    </PeekCard>
  );
}

function Shot({ people }: { people: Player[] }) {
  const [target, setTarget] = useState<Player | null>(null);
  if (target) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3">
        <Avatar avatarId={target.avatarId} size={7} />
        <p className="text-center text-xl">Atirar em <b>{target.name}</b>?</p>
        <Button size="lg" sound="none" onClick={() => act('shoot', { targetId: target.id })}>Atirar</Button>
        <Button size="md" variant="quiet" sound="back" onClick={() => setTarget(null)}>Escolher outro</Button>
      </div>
    );
  }
  return (
    <>
      <h1 className="text-center font-display text-3xl leading-tight">Seu último tiro</h1>
      <p className="px-2 text-center text-base font-semibold text-lilac">Quem vai junto com você?</p>
      <People people={people} onPick={(id) => setTarget(people.find((p) => p.id === id) ?? null)} />
      <Button size="md" variant="quiet" onClick={() => act('shoot', { targetId: null })}>Poupar todo mundo</Button>
    </>
  );
}

/** The dead know everything and still get a say. */
function Ghost({ priv, people, answering }: { priv: SleepingVillagePrivateState; people: Player[]; answering: boolean }) {
  const q = priv.spiritQuestion;
  const roles = priv.allRoles ?? {};
  if (answering && q?.targetId) {
    const real = roles[q.targetId];
    return (
      <>
        <h1 className="text-center font-display text-3xl leading-tight">A cartomante pergunta</h1>
        <div className="px px-foam flex items-center justify-center gap-4 px-4 py-3">
          {real && <RoleSprite role={real} size={4} />}
          <p className="text-left"><b className="block text-2xl leading-tight">{q.targetName} é lobo?</b>{real && <span className="text-base">A verdade: {ROLES[real].name.toLowerCase()}. Minta se quiser.</span>}</p>
        </div>
        <div className="grid min-h-[10rem] flex-1 grid-rows-2 gap-1 landscape:min-h-[6rem] landscape:grid-cols-2 landscape:grid-rows-1">
          {([true, false] as const).map((yes) => (
            <button key={String(yes)} type="button" aria-pressed={priv.myAnswer === yes} onClick={() => { sfx.sent(); act('answer', { yes }); }}
              className={`px press font-display text-6xl text-ink ${yes ? '[--bg:#8BE06A] [--drop:#3C7A26]' : '[--bg:#FF6A4D] [--drop:#A8331D]'} ${priv.myAnswer !== null && priv.myAnswer !== yes ? 'opacity-40' : ''}`}>{yes ? 'SIM' : 'NÃO'}</button>
          ))}
        </div>
      </>
    );
  }
  return (
    <>
      <div className="flex items-center justify-center gap-3 py-1 text-lilac"><Icon name="ghost" size={2.5} /><h1 className="font-display text-3xl leading-tight text-foam">Você é um fantasma</h1></div>
      <p className="px-2 text-center text-base font-semibold text-lilac">{answering ? 'A cartomante ficou em silêncio.' : 'Agora você sabe de tudo. Não conte!'}</p>
      <ul className="scroll-soft grid min-h-0 flex-1 auto-rows-min grid-cols-2 content-start gap-y-0.5 overflow-y-auto landscape:grid-cols-4">
        {people.filter((p) => roles[p.id]).map((p) => (
          <li key={p.id} className="px flex min-w-0 items-center gap-2 px-2 py-1 [--n:0.125rem]">
            <RoleSprite role={roles[p.id]!} size={2.5} />
            <span className="min-w-0 leading-tight"><b className="block truncate text-base">{p.name}</b><span className="block truncate text-sm text-lilac">{ROLES[roles[p.id]!].name}</span></span>
          </li>
        ))}
      </ul>
    </>
  );
}
