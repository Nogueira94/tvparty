import { getSocket } from './socket.ts';
import { useRoomStore } from './stores/room.store.ts';

/** What opens a seat again. `left`: the person pressed "Sair", so nothing brings them back on its own. */
interface Session { code: string; playerId: string; secret: string; left?: boolean }

export const isPhone = () => window.location.pathname.startsWith('/join');
export const codeInAddress = () => /^\/join\/([a-z]{4})/i.exec(window.location.pathname)?.[1]?.toUpperCase() ?? null;

/** Kept by the tab: two TVs may be open in the same browser. */
const TV_KEY = 'tvpg:tv';
/** Kept by the whole browser: scanning the QR code again opens another tab, and it is still the same person. */
const SEATS_KEY = 'tvpg:seats';
const MAX_SEATS = 8;
let inMemory: Session[] = []; // where the browser does not let pages keep anything

const isSession = (s: unknown): s is Session =>
  typeof s === 'object' && s !== null && (['code', 'playerId', 'secret'] as const).every((k) => typeof (s as Session)[k] === 'string');

/** One per room, the latest first. */
function seats(): Session[] {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(SEATS_KEY) ?? 'null');
    return Array.isArray(list) ? list.filter(isSession) : inMemory;
  } catch { return inMemory; }
}

function keepSeats(list: Session[]): void {
  inMemory = list.slice(0, MAX_SEATS);
  try { localStorage.setItem(SEATS_KEY, JSON.stringify(inMemory)); } catch { /* private mode */ }
}

/** The address always says the room, so each tab knows its own and a refresh comes back to it. */
function showInAddress(code: string | null): void {
  const path = code ? `/join/${code}` : '/join';
  if (window.location.pathname !== path) window.history.replaceState(window.history.state, '', path);
}

export function saveSession(s: Session): void {
  if (isPhone()) {
    keepSeats([s, ...seats().filter((x) => x.code !== s.code)]);
    showInAddress(s.code);
    return;
  }
  sessionStorage.setItem(TV_KEY, JSON.stringify(s));
}

/** The seat this phone has in a room, even if the person has left it. */
export const seatIn = (code: string): Session | undefined => seats().find((s) => s.code === code);

/** The seat to go back to right away. */
export function readSession(): Session | null {
  if (isPhone()) {
    const code = codeInAddress(), s = code ? seatIn(code) : seats()[0];
    return s && !s.left ? s : null;
  }
  try {
    const s: unknown = JSON.parse(sessionStorage.getItem(TV_KEY) ?? 'null');
    return isSession(s) ? s : null;
  } catch { return null; }
}

/** The room is over. */
export function clearSession(): void {
  if (!isPhone()) { sessionStorage.removeItem(TV_KEY); return; }
  const over = readSession()?.code;
  keepSeats(seats().filter((s) => s.code !== over));
  showInAddress(null);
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
  const s = readSession();
  if (isPhone() && s) saveSession({ ...s, left: true }); // coming back, the trophies are still there
  else clearSession();
  useRoomStore.getState().reset();
}
