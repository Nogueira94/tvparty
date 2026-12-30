import { AVATARS } from '@tv-party-games/shared';
import type { AvatarId } from '@tv-party-games/shared';
import { PixelArtAvatar } from './PixelArtAvatar.tsx';
import { sfx } from '../../audio/sound.ts';

export function Avatar({ avatarId, size = 3, connected = true, className = '' }: {
  avatarId: AvatarId; size?: number; connected?: boolean; className?: string;
}) {
  return (
    <span className={`block shrink-0 ${connected ? '' : 'opacity-40 grayscale'} ${className}`}>
      <PixelArtAvatar avatarId={avatarId} size={size} />
    </span>
  );
}

export function AvatarPicker({ selected, onSelect }: { selected: AvatarId; onSelect: (id: AvatarId) => void }) {
  return (
    <div className="grid grid-cols-4 gap-x-1.5 gap-y-2.5" role="radiogroup" aria-label="Personagem">
      {AVATARS.map((a, i) => {
        const on = a.id === selected;
        return (
          <button
            key={a.id}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={a.label}
            onClick={() => { sfx.join(i); onSelect(a.id); }}
            className={`px press flex flex-col items-center gap-1 pt-1.5 pb-1 [--n:0.1875rem] ${on ? 'px-beer' : ''}`}
          >
            <PixelArtAvatar avatarId={a.id} size={2.75} />
            <span className={`text-xs leading-tight ${on ? 'font-bold text-ink' : 'text-lilac'}`}>{a.label}</span>
          </button>
        );
      })}
    </div>
  );
}
