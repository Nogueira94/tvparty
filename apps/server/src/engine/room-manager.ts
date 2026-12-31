import { randomInt } from 'node:crypto';
import { LIMITS } from '../socket/limits.js';
import type { Limits } from '../socket/limits.js';
import { Room } from './room.js';

const ROOM_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // no I or O (confusing)
const CODE_LENGTH = 4;
const CLEANUP_MS = 60_000;
/** Everybody may go to dinner and come back; a room where nobody ever sat is not worth keeping. */
const EMPTY_TTL_MS = 4 * 60 * 60 * 1000;
const UNUSED_TTL_MS = 30 * 60 * 1000;

/** From the generator for secrets: with Math.random, a few codes are enough to work out the next ones. */
const generateCode = () => Array.from({ length: CODE_LENGTH }, () => ROOM_CODE_CHARS[randomInt(ROOM_CODE_CHARS.length)]).join('');

export class RoomManager {
  private readonly rooms: Map<string, Room> = new Map();
  /** Straight from a connection to its room. Each room keeps its own part. */
  private readonly seats: Map<string, Room> = new Map();
  private readonly cleanupInterval: NodeJS.Timeout;

  constructor(private readonly limits: Pick<Limits, 'rooms' | 'roomsPerAddress'> = LIMITS) {
    this.cleanupInterval = setInterval(() => this.cleanup(), CLEANUP_MS);
    this.cleanupInterval.unref();
  }

  /** Null when there is no space, not even by letting go of a room where nobody is. */
  create(hostSocketId: string, tvId: string | null = null, address = ''): Room | null {
    const all = [...this.rooms.values()], neighbours = all.filter((r) => r.address === address);
    if (neighbours.length >= this.limits.roomsPerAddress && !this.dropEmpty(neighbours)) return null;
    if (this.rooms.size >= this.limits.rooms && !this.dropEmpty(all)) return null;

    let code: string;
    do {
      code = generateCode();
    } while (this.rooms.has(code));

    const room = new Room({ code, hostSocketId, tvId, address, seats: this.seats });
    this.rooms.set(code, room);
    return room;
  }

  get(code: string): Room | undefined {
    return this.rooms.get(code.toUpperCase());
  }

  getBySocketId(socketId: string): Room | undefined {
    return this.seats.get(socketId);
  }

  delete(code: string): void {
    this.rooms.get(code)?.close();
    this.rooms.delete(code);
  }

  get size(): number { return this.rooms.size; }

  /** The one that has been empty for longest. */
  private dropEmpty(among: Room[]): boolean {
    const [oldest] = among.filter((r) => r.emptySince !== null).sort((a, b) => a.emptySince! - b.emptySince!);
    if (oldest) this.delete(oldest.code);
    return !!oldest;
  }

  cleanup(now = Date.now()): void {
    for (const [code, room] of this.rooms) {
      if (room.emptySince !== null && now - room.emptySince > (room.players.size ? EMPTY_TTL_MS : UNUSED_TTL_MS)) this.delete(code);
    }
  }

  destroy(): void {
    clearInterval(this.cleanupInterval);
    for (const room of this.rooms.values()) room.gameRunner?.destroy();
  }
}
