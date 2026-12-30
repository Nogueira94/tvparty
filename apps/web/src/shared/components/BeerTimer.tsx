import { useEffect, useRef } from 'react';
import { useRemaining } from '../../hooks/useRemaining.ts';
import { sfx } from '../../audio/sound.ts';

interface Props {
  leftMs: number;
  totalMs: number;
  audible?: boolean; // the TV ticks, phones stay quiet
  compact?: boolean;
}

/** Time is a glass of beer lying on its side, draining. */
export function BeerTimer({ leftMs, totalMs, audible = false, compact = false }: Props) {
  const left = useRemaining(leftMs);
  const seconds = Math.ceil(left / 1000);
  const pct = Math.min(1, left / Math.max(1, totalMs));
  const urgent = seconds <= 5;

  const last = useRef(seconds);
  useEffect(() => {
    if (seconds < last.current && audible && urgent && seconds > 0) sfx.tick(seconds <= 3);
    last.current = seconds;
  }, [seconds, audible, urgent]);

  const h = compact ? 'h-4' : 'h-10';
  return (
    <div className={`flex items-center flex-1 min-w-0 ${compact ? 'gap-2' : 'gap-5'}`} role="timer" aria-label={`${seconds} segundos`}>
      <span
        className={`font-display tabular-nums text-right leading-none ${compact ? 'w-8 text-2xl' : 'w-20 text-6xl'} ${urgent ? 'text-ember' : 'text-foam'}`}
        style={urgent && seconds > 0 && !compact ? { animation: 'shake 0.25s steps(2) infinite' } : undefined}
      >
        {seconds}
      </span>
      <div className={`px px-night flex-1 ${h} relative overflow-visible ${compact ? '[--n:0.125rem]' : ''}`}>
        <div className="absolute inset-0 overflow-hidden">
          <div
            className="absolute inset-y-0 left-0 transition-[width] duration-100 ease-linear"
            style={{ width: `${pct * 100}%`, background: urgent ? '#FF6A4D' : '#FFB51F' }}
          >
            <div className="absolute inset-x-0 bottom-0 h-1/3" style={{ background: urgent ? '#C93F27' : '#E8820C' }} />
            <div className="absolute inset-x-0 top-0 h-[15%] bg-white/35" />
            {/* the head of foam rides the surface */}
            <div className={`absolute inset-y-0 right-0 bg-foam ${compact ? 'w-2' : 'w-6'}`}>
              <div className="absolute right-full top-0 h-1/4 w-1/2 bg-foam" />
              <div className="absolute right-full top-1/2 h-1/4 w-1/3 bg-foam" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
