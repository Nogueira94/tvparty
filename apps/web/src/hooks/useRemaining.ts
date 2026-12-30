import { useEffect, useRef, useState } from 'react';
import { useRoomStore } from '../stores/room.store.ts';

/**
 * The server only sends the time left when something happens, so count down locally
 * from the moment the state arrived.
 */
export function useRemaining(leftMs: number): number {
  const receivedAt = useRoomStore((s) => s.stateReceivedAt);
  const paused = useRoomStore((s) => s.phaseResults !== null);
  const deadline = useRef(0);
  deadline.current = receivedAt + leftMs;
  const [, redraw] = useState(0);

  useEffect(() => {
    if (paused) return;
    const id = setInterval(() => redraw((n) => n + 1), 100);
    return () => clearInterval(id);
  }, [paused]);

  if (paused) return leftMs;
  return Math.max(0, Math.min(leftMs, deadline.current - performance.now()));
}
