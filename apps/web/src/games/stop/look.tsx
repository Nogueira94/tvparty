import type { StopThemeId } from '@tv-party-games/shared';
import { Icon } from '../../shared/pixel/art.tsx';
import type { IconName } from '../../shared/pixel/art.tsx';

/** A theme is a picture and a colour before it is a name. */
export const LOOK: Record<StopThemeId, { icon: IconName; color: string }> = {
  names: { icon: 'person', color: '#FFE36B' },
  animals: { icon: 'paw', color: '#FFB07A' },
  places: { icon: 'pin', color: '#FF8FB4' },
  foods: { icon: 'apple', color: '#8BE06A' },
  objects: { icon: 'umbrella', color: '#4FD8E6' },
  colors: { icon: 'drop', color: '#C98BFF' },
  jobs: { icon: 'briefcase', color: '#FFB51F' },
  transport: { icon: 'bus', color: '#6BA6FF' },
  sports: { icon: 'ball', color: '#5FE0B0' },
  screen: { icon: 'film', color: '#FF9A66' },
  music: { icon: 'music', color: '#A79BFF' },
  cars: { icon: 'car', color: '#FF7A6B' },
};

/** The reveal on the TV, in ms: STOP!, and then the answers. The sounds follow it. */
export const ANSWERS_AT = 1_300;

export function ThemeTile({ theme, size, notch = 0.25 }: { theme: StopThemeId; size: number; notch?: number }) {
  const { icon, color } = LOOK[theme];
  return (
    <span className="px flex shrink-0 items-center justify-center text-ink" style={{ ['--bg' as string]: color, ['--n' as string]: `${notch}rem`, width: `${size}rem`, height: `${size}rem` }}>
      <Icon name={icon} size={size * 0.68} />
    </span>
  );
}

export function LetterTile({ letter, size, notch = 0.25 }: { letter: string; size: number; notch?: number }) {
  return (
    <span className="px px-foam flex shrink-0 items-center justify-center overflow-hidden font-display leading-none" style={{ ['--n' as string]: `${notch}rem`, width: `${size}rem`, height: `${size}rem`, fontSize: `${size * 1.2}rem` }} data-testid="letter">
      {letter}
    </span>
  );
}
