import { memo, useEffect, useRef } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { CANVAS } from '@tv-party-games/shared';
import type { DrawOp, Stroke } from '@tv-party-games/shared';
import { Painter } from './painter.ts';

const SIDE = 120;

/** A square with a pinked edge: one tooth every four pixels. */
function pinked(inset: number): string {
  const a = inset, b = SIDE - inset;
  let d = `M${a + 1} ${a + 1}H${b - 1}V${b - 1}H${a + 1}z`;
  for (let i = 4; i < SIDE - 5; i += 4) d += `M${i} ${a}h2v1h-2zM${i} ${b - 1}h2v1h-2zM${a} ${i}h1v2h-1zM${b - 1} ${i}h1v2h-1z`;
  return d;
}
const EDGE = pinked(0), PAPER = pinked(1);
const DOTS = Array.from({ length: 27 }, (_, i) => 7 + i * 4).map((i) => `M${i} 6h2v1h-2zM${i} 113h2v1h-2zM6 ${i}h1v2h-1zM113 ${i}h1v2h-1z`).join('');

/** The bar's paper: embossed border, the folds, the house name and the ring of somebody's glass. */
const Print = memo(function Print({ plain }: { plain: boolean }) {
  return (
    <svg viewBox={`0 0 ${SIDE} ${SIDE}`} shapeRendering="crispEdges" className="absolute inset-0 h-full w-full" aria-hidden>
      <path d={EDGE} fill="#1C0C33" />
      <path d={PAPER} fill="#FFFDF7" />
      <path d={DOTS} fill="#E9DCC0" />
      <path d="M9 9h102v102H9zM10 10v100h100V10z" fillRule="evenodd" fill="#F4EBD8" />
      <path d="M60 2h1v116h-1zM2 60h116v1H2z" fill="#F1E8D6" />
      <path d="M61 2h1v116h-1zM2 61h116v1H2z" fill="#FFFFFF" />
      {!plain && (
        <>
          <circle cx="93" cy="26" r="13" fill="none" stroke="#FBE7BC" strokeWidth="2" />
          <text x="60" y="108" textAnchor="middle" fontSize="6.4" fontFamily='"Jersey 10"' fill="#EBCF9C" letterSpacing="0.6">Bar do Caneco</text>
        </>
      )}
    </svg>
  );
});

export function Napkin({ children, className = '', style, plain = false }: { children?: ReactNode; className?: string; style?: CSSProperties; plain?: boolean }) {
  return (
    <div className={`relative aspect-square shrink-0 ${className}`} style={style}>
      <span className="absolute inset-0 translate-x-[1.2%] translate-y-[1.8%] bg-ink/40" />
      <Print plain={plain} />
      {children}
    </div>
  );
}

const LAYER = 'pixelated absolute inset-0 h-full w-full';

/** Follows a list of operations as it grows. */
export function LiveDrawing({ ops, label }: { ops: readonly DrawOp[]; label: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const painter = useRef<Painter | null>(null);
  useEffect(() => {
    painter.current ??= new Painter(canvas.current!.getContext('2d')!);
    painter.current.sync(ops);
  }, [ops]);
  return <canvas ref={canvas} width={CANVAS} height={CANVAS} className={LAYER} role="img" aria-label={label} data-testid="desenho" />;
}

/** A finished drawing. */
export function StillDrawing({ strokes, label }: { strokes: readonly Stroke[]; label: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const p = new Painter(canvas.current!.getContext('2d')!);
    p.redraw(strokes);
    p.show();
  }, [strokes]);
  return <canvas ref={canvas} width={CANVAS} height={CANVAS} className={LAYER} role="img" aria-label={label} />;
}
