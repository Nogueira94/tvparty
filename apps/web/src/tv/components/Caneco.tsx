import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Mascote, useMascoteState } from '../../shared/mascote/Mascote.tsx';
import { useCaneco } from '../caneco.ts';

interface Props {
  size: number;
  bubble?: 'left' | 'right' | 'above';
  walking?: 'left' | 'right' | null; // legs moving; whoever renders him does the moving
}

/** Caneco, standing on whatever is below him. His bubble opens to the left unless told otherwise. */
export function Caneco({ size, bubble = 'left', walking = null }: Props) {
  const { anim, text, cue } = useCaneco();
  const state = useMascoteState(anim);

  useEffect(() => {
    state.play(walking ? 'andando' : anim);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cue, walking !== null]);

  const above = bubble === 'above';
  const box = { left: 'right-[82%] w-max max-w-[26rem] origin-bottom-right', right: 'left-[82%] w-max max-w-[26rem] origin-bottom-left', above: '-inset-x-4 flex justify-center origin-bottom' }[bubble];
  const tip = { left: 'right-4', right: 'left-4', above: 'left-1/2 -ml-2' }[bubble];
  return (
    <div className="relative" style={{ width: `${size}rem`, height: `${size}rem` }}>
      <Mascote state={state} size={size} flip={walking === 'left'} />
      <AnimatePresence>
        {text && (
          <motion.div
            key={text}
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className={`absolute z-20 ${box}`}
            style={{ bottom: above ? '80%' : '58%' }}
          >
            <div className="px px-foam px-5 py-3 text-2xl font-semibold leading-snug" role="status">{text}</div>
            <div className={`absolute -bottom-2 h-4 w-4 bg-foam ${tip}`} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
