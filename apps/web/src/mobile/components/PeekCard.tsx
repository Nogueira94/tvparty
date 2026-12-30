import { useState } from 'react';
import type { ReactNode } from 'react';
import { Icon } from '../../shared/pixel/art.tsx';
import { sfx } from '../../audio/sound.ts';

/** Hold to peek, so nobody reads your secret over your shoulder. */
export function PeekCard({ color, small = false, onPeek, children }: { color: string; small?: boolean; onPeek?: () => void; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const show = () => { setOpen(true); onPeek?.(); sfx.tap(); };
  return (
    <button type="button"
      onPointerDown={show} onPointerUp={() => setOpen(false)} onPointerLeave={() => setOpen(false)} onPointerCancel={() => setOpen(false)}
      onKeyDown={(e) => { if ((e.key === 'Enter' || e.key === ' ') && !open) show(); }} onKeyUp={() => setOpen(false)} onContextMenu={(e) => e.preventDefault()}
      className={`px flex select-none flex-col items-center justify-center gap-3 px-6 text-center text-ink [--n:0.375rem] [touch-action:none] [-webkit-touch-callout:none] ${small ? 'min-h-56 w-64 py-3' : 'flex-1'}`}
      style={{ ['--bg' as string]: open ? color : '#FFB51F' }}>
      {open ? children : (
        <>
          <Icon name="eye" size={small ? 3 : 5} />
          <span className={`font-display leading-tight ${small ? 'text-2xl' : 'text-4xl'}`}>Toque e segure para ver seu papel</span>
        </>
      )}
    </button>
  );
}
