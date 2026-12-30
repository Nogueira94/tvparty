import { GuardanapoProvider } from './context.tsx';
import TV from './TV.tsx';
import Mobile from './Mobile.tsx';

export function GuardanapoTVWrapper() {
  return (
    <GuardanapoProvider>
      <TV />
    </GuardanapoProvider>
  );
}

export function GuardanapoMobileWrapper() {
  return (
    <GuardanapoProvider>
      <Mobile />
    </GuardanapoProvider>
  );
}
