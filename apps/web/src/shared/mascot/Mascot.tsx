import { useRef, useEffect, useState, useCallback } from 'react';
import manifestData from './manifest.json';

// ─── Types ────────────────────────────────────────────────────────────────────

interface AnimDef {
  name: string;
  group: string;
  label: string;
  frames: number;
  fps: number;
  loop: boolean;
  size: number;
  poster: number;
}

export type MascotAnimName =
  | 'happy' | 'excited' | 'surprised' | 'thoughtful' | 'confused' | 'sad'
  | 'angry' | 'winking' | 'in_love' | 'sleepy'
  | 'idle' | 'thumbs_up' | 'pointing' | 'waving' | 'thinking' | 'celebrating'
  | 'dancing' | 'challenging' | 'smiling'
  | 'walking' | 'running'
  | 'jumping' | 'falling' | 'getting_up' | 'slapping' | 'party_dancing'
  | 'victory' | 'pointing_talking'
  | 'entrance' | 'exit' | 'presenting' | 'explaining'
  | 'surprise' | 'woohoo' | 'oops' | 'what' | 'laughing'
  | 'holding_sign' | 'holding_trophy' | 'holding_heart' | 'holding_die'
  | 'fx_stars' | 'fx_hearts' | 'fx_confetti' | 'fx_sparks' | 'fx_smoke';

// ─── Manifest lookup ──────────────────────────────────────────────────────────

const MANIFEST = new Map<string, AnimDef>(
  (manifestData as AnimDef[]).map((d) => [d.name, d]),
);

export function getAnimDef(name: string): AnimDef | undefined {
  return MANIFEST.get(name);
}

// ─── Image strip cache ────────────────────────────────────────────────────────

const stripCache = new Map<string, HTMLImageElement>();

function getStrip(name: string): HTMLImageElement {
  let img = stripCache.get(name);
  if (!img) {
    img = new Image();
    img.src = `/mascot/strips/${name}.png`;
    stripCache.set(name, img);
  }
  return img;
}

// Pre-warm the most common strips so they're ready on first render
(['idle', 'happy', 'entrance', 'waving', 'thumbs_up'] as MascotAnimName[]).forEach(getStrip);

// ─── Controller state ─────────────────────────────────────────────────────────

interface PlayConfig {
  anim: string;
  times: number;       // 0 = infinite loop, >0 = finite
  then: string | null; // null = hold last frame, string = chain to this anim
  onEnd?: () => void;
}

export interface MascotController {
  /** @internal consumed by <Mascot /> */
  _config: React.MutableRefObject<PlayConfig>;
  _tick: number;
  current: string;
  play: (
    anim: MascotAnimName,
    opts?: { times?: number; then?: MascotAnimName | null; onEnd?: () => void },
  ) => void;
}

/**
 * Returns a controller to drive a <Mascot />.
 * Hoist this in your component and pass it as the `state` prop.
 */
export function useMascotState(initial: MascotAnimName = 'idle'): MascotController {
  const def = MANIFEST.get(initial);
  const _config = useRef<PlayConfig>({
    anim: initial,
    times: def?.loop ? 0 : 1,
    then: def?.loop ? null : 'idle',
  });
  const [tick, setTick] = useState(0);
  const [current, setCurrent] = useState<string>(initial);

  const play = useCallback(
    (
      anim: MascotAnimName,
      opts: { times?: number; then?: MascotAnimName | null; onEnd?: () => void } = {},
    ) => {
      const d = MANIFEST.get(anim);
      if (!d) return;
      // Pre-load upcoming strips
      getStrip(anim);
      if (opts.then) getStrip(opts.then);

      _config.current = {
        anim,
        times: opts.times ?? (d.loop ? 0 : 1),
        then: 'then' in opts ? (opts.then ?? null) : d.loop ? null : 'idle',
        ...(opts.onEnd !== undefined && { onEnd: opts.onEnd }),
      };
      setCurrent(anim);
      setTick((t) => t + 1);
    },
    [],
  );

  return { _config, _tick: tick, current, play };
}

// ─── Component ────────────────────────────────────────────────────────────────

interface MascotProps {
  state: MascotController;
  /** Display size in rem */
  size?: number;
  /** Mirror horizontally (all side-on anims face right by default) */
  flip?: boolean;
  className?: string;
}

/**
 * Renders the beer-mug mascot using a canvas sprite player.
 * He stands on the bottom edge of a size×size box.
 */
export function Mascot({ state, size = 10, flip = false, className }: MascotProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  // Drawn at native resolution and scaled by CSS, so he stays crisp from 720p to 4K
  const cell = MANIFEST.get(state.current)?.size ?? 160;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    // Snapshot the config so this effect closure is stable
    const cfg: PlayConfig = { ...state._config.current };
    const def = MANIFEST.get(cfg.anim);
    if (!def) return;

    let rafId = 0;
    let alive = true;
    const msPerFrame = 1000 / def.fps;
    const strip = getStrip(cfg.anim);

    function draw(frame: number) {
      const c = canvasRef.current;
      if (!c || !alive) return;
      const ctx = c.getContext('2d');
      if (!ctx) return;

      const cell = def!.size;
      const sx = Math.min(frame, def!.frames - 1) * cell;
      ctx.clearRect(0, 0, cell, cell);
      ctx.drawImage(strip, sx, 0, cell, cell, 0, 0, cell, cell);
    }

    let startTime = -1;

    function tick(now: number) {
      if (!alive) return;
      if (startTime < 0) startTime = now;

      const elapsed = now - startTime;
      const totalFrameIdx = Math.floor(elapsed / msPerFrame);
      const maxFrames = cfg.times > 0 ? cfg.times * def!.frames : Infinity;

      if (totalFrameIdx >= maxFrames) {
        draw(def!.frames - 1);
        alive = false;
        const { then, onEnd } = cfg;
        if (then) state.play(then as MascotAnimName);
        onEnd?.();
        return;
      }

      draw(totalFrameIdx % def!.frames);
      rafId = requestAnimationFrame(tick);
    }

    function start() {
      if (!alive) return;
      draw(def!.poster);
      rafId = requestAnimationFrame(tick);
    }

    if (strip.complete && strip.naturalWidth > 0) {
      start();
    } else {
      strip.addEventListener('load', start, { once: true });
    }

    return () => {
      alive = false;
      cancelAnimationFrame(rafId);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state._tick]);

  return (
    <canvas
      ref={canvasRef}
      width={cell}
      height={cell}
      className={`block shrink-0 ${className ?? ''}`}
      style={{ width: `${size}rem`, height: `${size}rem`, imageRendering: 'pixelated', transform: flip ? 'scaleX(-1)' : undefined }}
      role="img"
      aria-label="Caneco, o mascote"
    />
  );
}

// ─── Convenience wrapper ──────────────────────────────────────────────────────

interface MascotSimpleProps {
  anim: MascotAnimName;
  size?: number;
  flip?: boolean;
  className?: string;
}

/**
 * Lightweight version for static / auto-looping placements.
 * Automatically loops if the animation is marked as loop in the manifest,
 * or plays once and holds if it's a one-shot.
 */
export function MascotSimple({ anim, size = 10, flip = false, className }: MascotSimpleProps) {
  const state = useMascotState(anim);

  useEffect(() => {
    state.play(anim);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [anim]);

  return <Mascot state={state} size={size} flip={flip} {...(className !== undefined && { className })} />;
}
