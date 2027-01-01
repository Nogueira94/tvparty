import type { ReactNode } from 'react';
import { MascotSimple } from '../../shared/mascot/Mascot.tsx';
import type { MascotAnimName } from '../../shared/mascot/Mascot.tsx';

/** Full-screen message: what happened, and where to look now. */
export function Notice({ anim, icon, title, tone = 'foam', children }: {
  anim?: MascotAnimName; icon?: ReactNode; title: ReactNode; tone?: 'foam' | 'lime' | 'ember' | 'beer'; children?: ReactNode;
}) {
  const color = { foam: 'text-foam', lime: 'text-lime', ember: 'text-ember', beer: 'text-beer' }[tone];
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center" role="status">
      {anim ? <MascotSimple anim={anim} size={10} /> : icon}
      <h1 className={`text-balance font-display text-4xl leading-none ${color}`}>{title}</h1>
      {children && <div className="max-w-xs text-lg leading-snug text-foam">{children}</div>}
    </div>
  );
}
