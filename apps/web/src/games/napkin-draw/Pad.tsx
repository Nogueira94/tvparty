import { useEffect, useRef, useState } from 'react';
import type { PointerEvent } from 'react';
import { CANVAS, ERASER, PEN_WIDTHS } from '@tv-party-games/shared';
import type { DrawOp } from '@tv-party-games/shared';
import { useRoomStore } from '../../stores/room.store.ts';
import { getSocket } from '../../socket.ts';
import { Icon } from '../../shared/pixel/art.tsx';
import { Napkin } from '../../shared/drawing/Napkin.tsx';
import { Painter, PENS } from '../../shared/drawing/painter.ts';
import { sfx } from '../../audio/sound.ts';

const SEND_EVERY_MS = 50;
const RETRY_MS = 500;
/** After a while without signal there is a lot to send, and the server refuses very large messages. */
const PIECE = { ops: 300, points: 8_000 };
function nextPiece(ops: DrawOp[], from: number): DrawOp[] {
  let to = from, points = 0;
  while (to < ops.length && to - from < PIECE.ops && points < PIECE.points) { const op = ops[to++]!; if ('p' in op) points += op.p.length; }
  return ops.slice(from, to);
}
const logOf = (turn: number): DrawOp[] => {
  const d = useRoomStore.getState().drawing;
  return d?.turn === turn ? d.ops : [];
};

/**
 * What is drawn shows here at once and leaves for the TV in small pieces. The store keeps every operation of the
 * turn, so after a lost packet or a dropped connection the phone goes on from wherever the server is.
 */
function usePaper(turn: number) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const painter = useRef<Painter | null>(null);
  const draft = useRef<DrawOp[]>([]); // painted, not in the list yet
  const mine = useRef<DrawOp[] | null>(null); // the list as this phone last wrote it
  const line = useRef<{ finger: number; x: number; y: number } | null>(null);

  function commit() {
    const ops = draft.current;
    if (!ops.length) return;
    draft.current = [];
    mine.current = [...logOf(turn), ...ops];
    useRoomStore.setState({ drawing: { turn, ops: mine.current } });
  }

  useEffect(() => {
    painter.current = new Painter(canvas.current!.getContext('2d')!);
    painter.current.sync(logOf(turn));
    // What was drawn before a reload may arrive after the paper is open
    const stop = useRoomStore.subscribe((s, prev) => {
      if (s.drawing && s.drawing !== prev.drawing && s.drawing.turn === turn && s.drawing.ops !== mine.current) painter.current!.sync(s.drawing.ops);
    });
    let sent = logOf(turn).length, busy = false, closed = false, rest = 0;

    const id = setInterval(() => {
      commit();
      const ops = logOf(turn), socket = getSocket();
      if (busy || closed || sent >= ops.length || !socket.connected || performance.now() < rest) return;
      busy = true;
      const from = sent;
      socket.timeout(4000).emit('game:draw', { turn, from, ops: nextPiece(ops, from) }, (err, res) => {
        busy = false;
        if (err || res.count < 0) { rest = performance.now() + RETRY_MS; return; }
        sent = Math.min(res.count, logOf(turn).length);
        if (!res.ok && res.count === from) closed = true; // time is up, or the paper is full
      });
    }, SEND_EVERY_MS);
    return () => { stop(); clearInterval(id); commit(); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turn]);

  function point(e: { clientX: number; clientY: number }) {
    const r = canvas.current!.getBoundingClientRect();
    const at = (v: number, from: number, size: number) => Math.max(0, Math.min(CANVAS, Math.round(((v - from) / size) * CANVAS)));
    return { x: at(e.clientX, r.left, r.width), y: at(e.clientY, r.top, r.height) };
  }

  return {
    canvas,
    down(e: PointerEvent<HTMLCanvasElement>, c: number, w: number) {
      if (line.current || e.button > 0) return; // one finger at a time
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      const { x, y } = point(e);
      line.current = { finger: e.pointerId, x, y };
      draft.current.push({ t: 'line', c, w, p: [x, y] });
      painter.current!.line({ c, w, p: [x, y] });
      painter.current!.show();
    },
    move(e: PointerEvent<HTMLCanvasElement>) {
      const l = line.current;
      if (!l || l.finger !== e.pointerId) return;
      const fine = e.nativeEvent.getCoalescedEvents?.() ?? [];
      const p: number[] = [];
      for (const at of fine.length ? fine : [e]) {
        const { x, y } = point(at);
        if (x === l.x && y === l.y) continue;
        l.x = x; l.y = y;
        p.push(x, y);
      }
      if (!p.length) return;
      const last = draft.current[draft.current.length - 1];
      if (last && 'p' in last) last.p.push(...p); else draft.current.push({ t: 'more', p });
      painter.current!.more(p);
      painter.current!.show();
    },
    up(e: PointerEvent<HTMLCanvasElement>) { if (line.current?.finger === e.pointerId) line.current = null; },
    edit(t: 'undo' | 'clear') {
      line.current = null;
      draft.current.push({ t });
      commit();
      painter.current!.sync(logOf(turn));
    },
  };
}

const TOOL = 'px press flex h-10 items-center justify-center [--n:0.125rem]';

/** The paper and the pens. Upright phones: paper on top. On their side: paper on the left. */
export function Pad({ turn, children }: { turn: number; children: React.ReactNode }) {
  const paper = usePaper(turn);
  const [color, setColor] = useState(0);
  const [width, setWidth] = useState(PEN_WIDTHS[1]!);
  const erasing = color === ERASER;

  return (
    <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] grid-rows-[auto_minmax(0,1fr)_auto] gap-1.5 px-2 pb-2 pt-2 landscape:grid-cols-[minmax(0,1fr)_17rem] landscape:grid-rows-[auto_minmax(0,1fr)] landscape:gap-x-3">
      <div className="landscape:col-start-2 landscape:row-start-1">{children}</div>
      <div className="flex min-h-0 items-center justify-center [container-type:size] landscape:col-start-1 landscape:row-span-2 landscape:row-start-1">
        <Napkin style={{ width: 'min(100cqw, 100cqh)' }}>
          <canvas ref={paper.canvas} width={CANVAS} height={CANVAS} aria-label="Seu guardanapo: desenhe aqui" data-testid="sheet"
            className="pixelated absolute inset-0 h-full w-full cursor-crosshair touch-none select-none"
            onPointerDown={(e) => paper.down(e, color, width)} onPointerMove={paper.move} onPointerUp={paper.up} onPointerCancel={paper.up} />
        </Napkin>
      </div>
      <div className="flex flex-col gap-0.5 landscape:col-start-2 landscape:self-end">
        <div className="grid grid-cols-5" role="radiogroup" aria-label="Cor">
          {PENS.map((pen, i) => (
            <button key={pen.name} type="button" role="radio" aria-checked={color === i} aria-label={pen.name} onClick={() => { sfx.tap(); setColor(i); }}
              className={`${TOOL} !h-9`} style={{ ['--bg' as string]: pen.hex, ...(color === i ? { ['--line' as string]: '#FFF4DC', ['--drop' as string]: '#FFF4DC' } : i === 0 ? { ['--line' as string]: '#5A3490', ['--drop' as string]: '#5A3490' } : {}) }}>
              {color === i && <Icon name="check" size={1.1} className="text-foam [filter:drop-shadow(0_0_1px_#1C0C33)]" />}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-6">
          {PEN_WIDTHS.map((w, i) => (
            <button key={w} type="button" aria-pressed={width === w} aria-label={['Ponta fina', 'Ponta média', 'Ponta grossa'][i]} onClick={() => { sfx.tap(); setWidth(w); }} className={`${TOOL} ${width === w ? 'px-beer' : 'text-lilac'}`}>
              <span className="block rounded-full bg-current" style={{ width: `${0.3 + i * 0.4}rem`, height: `${0.3 + i * 0.4}rem` }} />
            </button>
          ))}
          <button type="button" aria-pressed={erasing} aria-label="Borracha" onClick={() => { sfx.tap(); setColor(erasing ? 0 : ERASER); }} className={`${TOOL} ${erasing ? 'px-beer' : 'text-lilac'}`}><Icon name="eraser" size={1.4} /></button>
          <button type="button" aria-label="Desfazer" onClick={() => { sfx.back(); paper.edit('undo'); }} className={`${TOOL} text-lilac`}><Icon name="undo" size={1.3} /></button>
          <button type="button" aria-label="Limpar tudo" onClick={() => { sfx.back(); paper.edit('clear'); }} className={`${TOOL} text-lilac`}><Icon name="trash" size={1.3} /></button>
        </div>
      </div>
    </div>
  );
}
