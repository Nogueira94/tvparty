import { SaideiraProvider } from './context.tsx';
import TV from './TV.tsx';
import Mobile from './Mobile.tsx';

export function SaideiraTVWrapper() {
  return (
    <SaideiraProvider>
      <TV />
    </SaideiraProvider>
  );
}

export function SaideiraMobileWrapper() {
  return (
    <SaideiraProvider>
      <Mobile />
    </SaideiraProvider>
  );
}
