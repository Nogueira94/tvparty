import { ProfileProvider } from './context.tsx';
import TV from './TV.tsx';
import Mobile from './Mobile.tsx';

export function ProfileTVWrapper() {
  return (
    <ProfileProvider>
      <TV />
    </ProfileProvider>
  );
}

export function ProfileMobileWrapper() {
  return (
    <ProfileProvider>
      <Mobile />
    </ProfileProvider>
  );
}
