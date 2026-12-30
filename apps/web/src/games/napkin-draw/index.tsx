import { NapkinDrawProvider } from './context.tsx';
import TV from './TV.tsx';
import Mobile from './Mobile.tsx';

export function NapkinDrawTVWrapper() {
  return (
    <NapkinDrawProvider>
      <TV />
    </NapkinDrawProvider>
  );
}

export function NapkinDrawMobileWrapper() {
  return (
    <NapkinDrawProvider>
      <Mobile />
    </NapkinDrawProvider>
  );
}
