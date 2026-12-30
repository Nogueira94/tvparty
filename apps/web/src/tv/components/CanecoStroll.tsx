import { useEffect, useRef, useState } from 'react';
import { animate, motion, useMotionTemplate, useMotionValue, useReducedMotion } from 'framer-motion';
import { Caneco } from './Caneco.tsx';
import { cue, pick, useCaneco } from '../caneco.ts';

const STAGE = 120; // rem
const SPEED = 8.5; // rem per second: matches his steps, so the feet don't slide
const TALK_MS = 4500;
const REST_MS = 2200;
const REST = ['acenando', 'joinha', 'piscando', 'dancando', 'sorrindo'] as const;

/** Caneco walking up and down the counter. He stops whenever he has something to say. */
export function CanecoStroll({ size, bottom }: { size: number; bottom: number }) {
  const still = useReducedMotion();
  const cues = useCaneco((s) => s.cue);
  const far = STAGE - size - 2;
  const x = useMotionValue(still ? far : STAGE);
  const transform = useMotionTemplate`translateX(${x}rem)`;
  const [walking, setWalking] = useState<'left' | 'right' | null>(null);
  const [half, setHalf] = useState<'left' | 'right'>('right');
  const arriving = useRef(!still);
  const resting = useRef(false); // his own little gestures are cues too: they must not count as talking
  const pending = useRef<() => void>(() => {});

  function stop() { pending.current(); pending.current = () => {}; }

  function wait(ms: number, then: () => void) {
    const id = setTimeout(then, ms);
    pending.current = () => clearTimeout(id);
  }

  function walkTo(to: number, then: () => void) {
    setWalking(to < x.get() ? 'left' : 'right');
    const trip = animate(x, to, { duration: Math.abs(to - x.get()) / SPEED, ease: 'linear', onComplete: () => { setWalking(null); then(); } });
    pending.current = () => trip.stop();
  }

  function stroll() {
    useCaneco.setState({ text: null });
    // Somewhere on the other half, so every walk is worth the trip
    const to = x.get() > far / 2 ? 2 + Math.random() * (far * 0.35) : far - Math.random() * (far * 0.35);
    walkTo(to, () => {
      resting.current = true;
      cue(pick(REST) as (typeof REST)[number]);
      wait(REST_MS, stroll);
    });
  }

  useEffect(() => {
    if (!still) walkTo(far - 14, () => { arriving.current = false; wait(TALK_MS, stroll); });
    const off = x.on('change', (v) => setHalf(v > far / 2 ? 'right' : 'left'));
    return () => { stop(); off(); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (still || arriving.current) return;
    if (resting.current) { resting.current = false; return; }
    stop();
    setWalking(null);
    wait(TALK_MS, stroll);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cues]);

  return (
    <motion.div className="pointer-events-none absolute left-0" style={{ bottom: `${bottom}rem`, transform }} data-testid="caneco-passeando">
      <Caneco size={size} walking={walking} bubble={half === 'right' ? 'left' : 'right'} />
    </motion.div>
  );
}
