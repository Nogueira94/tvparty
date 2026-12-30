import { ThreeCluesProvider } from './context.tsx';
import TV from './TV.tsx';
import Mobile from './Mobile.tsx';

export function ThreeCluesTVWrapper() {
  return (
    <ThreeCluesProvider>
      <TV />
    </ThreeCluesProvider>
  );
}

export function ThreeCluesMobileWrapper() {
  return (
    <ThreeCluesProvider>
      <Mobile />
    </ThreeCluesProvider>
  );
}
