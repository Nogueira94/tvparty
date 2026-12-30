import { PerfilProvider } from './context.tsx';
import TV from './TV.tsx';
import Mobile from './Mobile.tsx';

export function PerfilTVWrapper() {
  return (
    <PerfilProvider>
      <TV />
    </PerfilProvider>
  );
}

export function PerfilMobileWrapper() {
  return (
    <PerfilProvider>
      <Mobile />
    </PerfilProvider>
  );
}
