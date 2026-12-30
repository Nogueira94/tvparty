import { DetetiveProvider } from './context.tsx';
import TV from './TV.tsx';
import Mobile from './Mobile.tsx';

export function DetetiveTVWrapper() {
  return (
    <DetetiveProvider>
      <TV />
    </DetetiveProvider>
  );
}

export function DetetiveMobileWrapper() {
  return (
    <DetetiveProvider>
      <Mobile />
    </DetetiveProvider>
  );
}
