import { SleepingVillageProvider } from './context.tsx';
import TV from './TV.tsx';
import Mobile from './Mobile.tsx';

export function SleepingVillageTVWrapper() {
  return (
    <SleepingVillageProvider>
      <TV />
    </SleepingVillageProvider>
  );
}

export function SleepingVillageMobileWrapper() {
  return (
    <SleepingVillageProvider>
      <Mobile />
    </SleepingVillageProvider>
  );
}
