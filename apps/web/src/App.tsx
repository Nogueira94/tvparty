import { useSocketSetup } from './hooks/useSocketSetup.ts';
import { isPhone } from './session.ts';
import TVApp from './tv/TVApp.tsx';
import MobileApp from './mobile/MobileApp.tsx';

// The address says who this is, and it never changes while the page is open: /join and /join/CODE are phones, / and
// /tv are the TV. An address that does not exist becomes the first one.
const goTo = (path: string) => window.history.replaceState(null, '', path);
if (!/^\/(tv|join(\/[^/]*)?)?\/?$/.test(window.location.pathname)) goTo('/');
/** Someone who types the TV's address on a phone wants to join, not to be the TV. */
if (window.location.pathname === '/' && window.matchMedia('(max-width: 600px) and (orientation: portrait)').matches) goTo('/join');

export default function App() {
  useSocketSetup();
  return isPhone() ? <MobileApp /> : <TVApp />;
}
