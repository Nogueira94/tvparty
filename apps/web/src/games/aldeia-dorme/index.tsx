import { AldeiaProvider } from './context.tsx';
import TV from './TV.tsx';
import Mobile from './Mobile.tsx';

export function AldeiaTVWrapper() {
  return (
    <AldeiaProvider>
      <TV />
    </AldeiaProvider>
  );
}

export function AldeiaMobileWrapper() {
  return (
    <AldeiaProvider>
      <Mobile />
    </AldeiaProvider>
  );
}
