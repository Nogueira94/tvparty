import { getSocket } from './socket.ts';
import { useRoomStore } from './stores/room.store.ts';

/** Remembers who this tab is, so a refresh or a dropped connection doesn't lose the seat. */
interface Session { code: string; playerId: string }

export const isPhone = () => window.location.pathname.startsWith('/join');
const key = () => (isPhone() ? 'tvpg:player' : 'tvpg:tv');

export function saveSession(s: Session): void {
  sessionStorage.setItem(key(), JSON.stringify(s));
}

export function readSession(): Session | null {
  try {
    const s = JSON.parse(sessionStorage.getItem(key()) ?? 'null') as Session | null;
    if (!s) return null;
    // Scanning another room's QR code beats the old seat
    const urlCode = /^\/join\/([a-z]{4})/i.exec(window.location.pathname)?.[1]?.toUpperCase();
    return urlCode && urlCode !== s.code ? null : s;
  } catch {
    return null;
  }
}

export function clearSession(): void {
  sessionStorage.removeItem(key());
}

export function leaveRoom(): void {
  getSocket().emit('room:leave', () => {});
  clearSession();
  useRoomStore.getState().reset();
}
