import { TresPistasProvider } from './context.tsx';
import TV from './TV.tsx';
import Mobile from './Mobile.tsx';

export function TresPistasTVWrapper() {
  return (
    <TresPistasProvider>
      <TV />
    </TresPistasProvider>
  );
}

export function TresPistasMobileWrapper() {
  return (
    <TresPistasProvider>
      <Mobile />
    </TresPistasProvider>
  );
}
