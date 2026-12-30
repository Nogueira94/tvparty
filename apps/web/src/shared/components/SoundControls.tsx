import { useSound, sfx } from '../../audio/sound.ts';
import { Icon } from '../pixel/art.tsx';

/** Music and effects switch off separately. Phones only have effects. */
export function SoundControls({ phone = false }: { phone?: boolean }) {
  const { music, sfx: fx, toggle } = useSound();
  const cls = `px press flex items-center justify-center ${phone ? 'w-9 h-9 [--n:0.125rem]' : 'w-12 h-12'}`;
  const size = phone ? 1.25 : 1.75;
  return (
    <div className="flex gap-1">
      {!phone && (
        <button type="button" className={`${cls} ${music ? 'text-beer' : 'text-lilac/50'}`} aria-pressed={music}
          aria-label={music ? 'Desligar música' : 'Ligar música'} onClick={() => { toggle('music'); sfx.tap(); }}>
          <span className="relative">
            <Icon name="music" size={size} />
            {!music && <span className="absolute left-1/2 -top-1 h-[130%] w-1 -translate-x-1/2 rotate-45 bg-brasa" />}
          </span>
        </button>
      )}
      <button type="button" className={`${cls} ${fx ? 'text-beer' : 'text-lilac/50'}`} aria-pressed={fx}
        aria-label={fx ? 'Desligar efeitos' : 'Ligar efeitos'} onClick={() => { toggle('sfx'); sfx.tap(); }}>
        <Icon name={fx ? 'sound' : 'mute'} size={size} />
      </button>
    </div>
  );
}
