import { useCallback, useSyncExternalStore } from 'react';

function useMedia(query: string): boolean {
  const subscribe = useCallback((tell: () => void) => {
    const media = window.matchMedia(query);
    media.addEventListener('change', tell);
    return () => media.removeEventListener('change', tell);
  }, [query]);
  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches);
}

/** Little height left: a small phone with the keyboard open. Whatever is not needed to type steps aside. */
export const useShort = (): boolean => useMedia('(max-height: 24rem)');
/** Room for things side by side. With the keyboard open even an upright phone counts as "landscape", so that does not tell. */
export const useWide = (): boolean => useMedia('(min-width: 31rem)');
