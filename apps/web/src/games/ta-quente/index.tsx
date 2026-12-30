import { TaQuenteProvider } from './context.tsx';
import TV from './TV.tsx';
import Mobile from './Mobile.tsx';

export function TaQuenteTVWrapper() {
  return (
    <TaQuenteProvider>
      <TV />
    </TaQuenteProvider>
  );
}

export function TaQuenteMobileWrapper() {
  return (
    <TaQuenteProvider>
      <Mobile />
    </TaQuenteProvider>
  );
}
