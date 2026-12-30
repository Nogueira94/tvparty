import type { ReactNode } from 'react';
import { MascoteSimple } from '../../shared/mascote/Mascote.tsx';
import type { MascoteAnimName } from '../../shared/mascote/Mascote.tsx';

/** Full-screen message: what happened, and where to look now. */
export function Notice({ anim, icon, title, tone = 'foam', children }: {
  anim?: MascoteAnimName; icon?: ReactNode; title: ReactNode; tone?: 'foam' | 'lima' | 'brasa' | 'beer'; children?: ReactNode;
}) {
  const color = { foam: 'text-foam', lima: 'text-lima', brasa: 'text-brasa', beer: 'text-beer' }[tone];
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center" role="status">
      {anim ? <MascoteSimple anim={anim} size={10} /> : icon}
      <h1 className={`font-display text-4xl leading-none ${color}`}>{title}</h1>
      {children && <div className="max-w-xs text-lg leading-snug text-foam">{children}</div>}
    </div>
  );
}
