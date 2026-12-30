import type { GameOverPayload } from '@tv-party-games/shared';
import { PlayersBar } from '../../tv/components/PlayersBar.tsx';
import { Icon } from '../../shared/pixel/art.tsx';
import { ROLES, WINNER_TITLE } from '../../types/aldeia-dorme.ts';
import type { AldeiaPublicState } from '../../types/aldeia-dorme.ts';
import { Cast } from './TV.tsx';

const SIDE = { aldeia: { color: '#8BE06A', side: '#3C7A26' }, lobos: { color: '#FF8A72', side: '#A8331D' }, bobo: { color: '#FF8FB4', side: '#D93A72' } };

export function AldeiaFinal({ over, counter }: { over: GameOverPayload; counter: number }) {
  const pub = over.publicState as AldeiaPublicState;
  const roleOf = (id: string) => pub.everyone?.find((f) => f.id === id)?.role;
  const won = (id: string) => { const r = roleOf(id); return !!r && ROLES[r].team === pub.winner; };
  const tone = SIDE[pub.winner ?? 'aldeia'];
  return (
    <>
      <div className="absolute inset-x-6 top-[9.5rem] flex flex-col items-center gap-7">
        <h1 className="extrude font-display text-[7rem] leading-none" style={{ color: tone.color, ['--side' as string]: tone.side }}>{WINNER_TITLE[pub.winner ?? 'aldeia']}</h1>
        {pub.everyone && <Cast everyone={pub.everyone} pub={pub} players={over.players} />}
      </div>
      <PlayersBar players={over.players} counter={counter} max={7} lit={(p) => won(p.id)} dim={(p) => !won(p.id)}
        badge={(p) => (won(p.id) ? <span className="text-beer"><Icon name="cup" size={1.9} label="Venceu" /></span> : null)} />
    </>
  );
}

export function aldeiaPhoneFinal(over: GameOverPayload, playerId: string): { title: string; detail: string } {
  const pub = over.publicState as AldeiaPublicState;
  const role = pub.everyone?.find((f) => f.id === playerId)?.role;
  return {
    title: role && ROLES[role].team === pub.winner ? 'Você venceu!' : 'Você perdeu',
    detail: `${WINNER_TITLE[pub.winner ?? 'aldeia']} ${role ? `Você era ${ROLES[role].name.toLowerCase()}.` : ''}`,
  };
}
