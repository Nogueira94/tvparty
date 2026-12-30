import { Routes, Route, Navigate } from 'react-router-dom';
import { useSocketSetup } from './hooks/useSocketSetup.ts';
import TVApp from './tv/TVApp.tsx';
import MobileApp from './mobile/MobileApp.tsx';

/** Someone who types the TV's address on a phone wants to join, not to be the TV. */
const onPhone = window.matchMedia('(max-width: 600px) and (orientation: portrait)').matches;

export default function App() {
  useSocketSetup();

  return (
    <Routes>
      <Route path="/" element={onPhone ? <Navigate to="/join" replace /> : <TVApp />} />
      <Route path="/tv" element={<TVApp />} />
      <Route path="/join" element={<MobileApp />} />
      <Route path="/join/:code" element={<MobileApp />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
