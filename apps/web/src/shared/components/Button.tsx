import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { sfx } from '../../audio/sound.ts';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'go' | 'quiet' | 'foam';
  size?: 'sm' | 'md' | 'lg' | 'xl';
  children: ReactNode;
  sound?: 'tap' | 'back' | 'none';
  primary?: boolean; // where the TV remote lands first
}

const VARIANT = { primary: 'px-beer', go: 'px-lime', quiet: '', foam: 'px-foam' };
const SIZE = {
  sm: 'px-3 py-1.5 text-base',
  md: 'px-5 py-2.5 text-xl',
  lg: 'px-7 py-3 text-2xl',
  xl: 'px-12 py-5 text-5xl',
};

export function Button({ variant = 'primary', size = 'md', className = '', sound = 'tap', primary, onClick, children, ...props }: ButtonProps) {
  return (
    <button
      type="button"
      {...props}
      {...(primary ? { 'data-primary': '', autoFocus: true } : {})}
      onClick={(e) => { if (sound !== 'none') sfx[sound](); onClick?.(e); }}
      className={`px press ${VARIANT[variant]} ${SIZE[size]} inline-flex items-center justify-center gap-[0.5em] font-display leading-none disabled:[--bg:#5A3490] disabled:[--drop:#1C0C33] disabled:text-lilac ${className}`}
    >
      {children}
    </button>
  );
}
