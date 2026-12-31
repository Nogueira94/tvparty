import { StopProvider } from './context.tsx';
import TV from './TV.tsx';
import Mobile from './Mobile.tsx';

export const StopTVWrapper = () => <StopProvider><TV /></StopProvider>;
export const StopMobileWrapper = () => <StopProvider><Mobile /></StopProvider>;
