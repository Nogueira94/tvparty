import { MegaSenhaProvider } from './context.tsx';
import TV from './TV.tsx';
import Mobile from './Mobile.tsx';

export function MegaSenhaTVWrapper() {
  return (
    <MegaSenhaProvider>
      <TV />
    </MegaSenhaProvider>
  );
}

export function MegaSenhaMobileWrapper() {
  return (
    <MegaSenhaProvider>
      <Mobile />
    </MegaSenhaProvider>
  );
}
