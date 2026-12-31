import { getSocket } from './socket.ts';
import { useRoomStore } from './stores/room.store.ts';

/** Remembers who this tab is, so a refresh or a dropped connection doesn't lose the seat. */
interface Session { code: string; playerId: string; secret: string }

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

/**
 * A random number that stays in this browser, so the games know what this TV has already played.
 * It says nothing about anybody. `randomUUID` only exists over HTTPS, and at home there is none.
 */
export function tvId(): string {
  try {
    const known = localStorage.getItem('tvpg:tv-id');
    if (known) return known;
    const hex = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
    const id = hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5');
    localStorage.setItem('tvpg:tv-id', id);
    return id;
  } catch { return ''; }
}

export function leaveRoom(): void {
  getSocket().emit('room:leave', () => {});
  clearSession();
  useRoomStore.getState().reset();
}
