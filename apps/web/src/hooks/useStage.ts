import { useEffect, useState } from 'react';

/** Counts the acts of a reveal: how many of `at` (ms) have passed. `skip` goes straight to the end. */
export function useStage(key: unknown, at: readonly number[], skip = false): number {
  const [stage, setStage] = useState(0);
  useEffect(() => {
    setStage(0);
    const ids = at.map((ms, i) => setTimeout(() => setStage(i + 1), ms));
    return () => ids.forEach(clearTimeout);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return skip ? at.length : stage;
}
