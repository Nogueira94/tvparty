import { LastCallProvider } from './context.tsx';
import TV from './TV.tsx';
import Mobile from './Mobile.tsx';

export function LastCallTVWrapper() {
  return (
    <LastCallProvider>
      <TV />
    </LastCallProvider>
  );
}

export function LastCallMobileWrapper() {
  return (
    <LastCallProvider>
      <Mobile />
    </LastCallProvider>
  );
}
