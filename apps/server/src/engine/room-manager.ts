import { Room } from './room.js';

const ROOM_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // no I or O (confusing)
const CODE_LENGTH = 4;
const ROOM_TTL_MS = 4 * 60 * 60 * 1000; // 4 hours

function generateCode(): string {
  let code = '';
  for (let i = 0; i < CODE_LENGTH; i++) {
    code += ROOM_CODE_CHARS[Math.floor(Math.random() * ROOM_CODE_CHARS.length)];
  }
  return code;
}

export class RoomManager {
  private rooms: Map<string, Room> = new Map();
  private cleanupInterval: NodeJS.Timeout;

  constructor() {
    // Periodically clean up stale rooms
    this.cleanupInterval = setInterval(() => this.cleanup(), 10 * 60 * 1000);
  }

  create(hostSocketId: string, tvId: string | null = null): Room {
    let code: string;
    do {
      code = generateCode();
    } while (this.rooms.has(code));

    const room = new Room({ code, hostSocketId, tvId });
    this.rooms.set(code, room);
    return room;
  }

  get(code: string): Room | undefined {
    return this.rooms.get(code.toUpperCase());
  }

  getBySocketId(socketId: string): Room | undefined {
    for (const room of this.rooms.values()) {
      if (room.getPlayerIdBySocket(socketId) !== undefined) return room;
    }
    return undefined;
  }

  delete(code: string): void {
    this.rooms.get(code)?.gameRunner?.destroy();
    this.rooms.delete(code);
  }

  private cleanup(): void {
    const now = Date.now();
    for (const [code, room] of this.rooms) {
      if (now - room.createdAt > ROOM_TTL_MS && room.isEmpty()) {
        this.delete(code);
      }
    }
  }

  destroy(): void {
    clearInterval(this.cleanupInterval);
    for (const room of this.rooms.values()) room.gameRunner?.destroy();
  }
}
