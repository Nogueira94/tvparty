import { PowderKegProvider } from './context.tsx';
import TV from './TV.tsx';
import Mobile from './Mobile.tsx';

export function PowderKegTVWrapper() {
  return (
    <PowderKegProvider>
      <TV />
    </PowderKegProvider>
  );
}

export function PowderKegMobileWrapper() {
  return (
    <PowderKegProvider>
      <Mobile />
    </PowderKegProvider>
  );
}
