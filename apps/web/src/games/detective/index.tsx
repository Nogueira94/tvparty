import { DetectiveProvider } from './context.tsx';
import TV from './TV.tsx';
import Mobile from './Mobile.tsx';

export function DetectiveTVWrapper() {
  return (
    <DetectiveProvider>
      <TV />
    </DetectiveProvider>
  );
}

export function DetectiveMobileWrapper() {
  return (
    <DetectiveProvider>
      <Mobile />
    </DetectiveProvider>
  );
}
