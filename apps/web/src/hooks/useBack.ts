import { useEffect, useRef } from 'react';
import { sfx } from '../audio/sound.ts';

const BACK_KEYS = ['Escape', 'GoBack', 'BrowserBack', 'XF86Back'];
const BACK_CODES = [10009, 461]; // Samsung Tizen, LG webOS

/**
 * The remote's Back button. Some TVs send a key, Android goes back in the browser history,
 * so keep one spare history entry to catch that. `handle` returns false when there is
 * nothing left to close and Back should really leave.
 */
export function useBack(handle: () => boolean): void {
  const latest = useRef(handle);
  latest.current = handle;

  useEffect(() => {
    const arm = () => window.history.pushState({ ...window.history.state, tvBack: true }, '');
    if (!window.history.state?.tvBack) arm();

    const onKey = (e: KeyboardEvent) => {
      if (!BACK_KEYS.includes(e.key) && !BACK_CODES.includes(e.keyCode)) return;
      if (latest.current()) { e.preventDefault(); sfx.back(); }
    };
    const onPop = () => {
      if (latest.current()) { sfx.back(); arm(); } else window.history.back();
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('popstate', onPop);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('popstate', onPop);
    };
  }, []);
}
