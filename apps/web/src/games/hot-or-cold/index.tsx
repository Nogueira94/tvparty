import { HotOrColdProvider } from './context.tsx';
import TV from './TV.tsx';
import Mobile from './Mobile.tsx';

export function HotOrColdTVWrapper() {
  return (
    <HotOrColdProvider>
      <TV />
    </HotOrColdProvider>
  );
}

export function HotOrColdMobileWrapper() {
  return (
    <HotOrColdProvider>
      <Mobile />
    </HotOrColdProvider>
  );
}
