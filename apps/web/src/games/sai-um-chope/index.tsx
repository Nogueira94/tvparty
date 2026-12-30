import { ChopeProvider } from './context.tsx';
import TV from './TV.tsx';
import Mobile from './Mobile.tsx';

export function ChopeTVWrapper() {
  return (
    <ChopeProvider>
      <TV />
    </ChopeProvider>
  );
}

export function ChopeMobileWrapper() {
  return (
    <ChopeProvider>
      <Mobile />
    </ChopeProvider>
  );
}
