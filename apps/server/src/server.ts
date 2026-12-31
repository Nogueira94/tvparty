import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { RequestListener } from 'node:http';
import { Server } from 'socket.io';
import type { ClientToServerEvents, ServerToClientEvents } from '@tv-party-games/shared';
import { RoomManager } from './engine/room-manager.js';
import { registerHandlers } from './socket/handlers.js';
import { LIMITS, MAX_MESSAGE_BYTES, Visitors } from './socket/limits.js';
import type { Limits } from './socket/limits.js';
import type { ContentStore } from './content/store.js';

export interface GameServerOptions {
  store: ContentStore;
  site?: RequestListener;
  origin?: string;
  limits?: Partial<Limits>;
  behindProxy?: boolean;
}

/** Rooms, limits and connections, without a port yet: `index.ts` opens it, and so do the tests. */
export function createGameServer({ store, site, origin = 'http://localhost:5173', limits: given, behindProxy = false }: GameServerOptions) {
  const limits: Limits = { ...LIMITS, ...given };
  const http = createServer(site);
  const io = new Server<ClientToServerEvents, ServerToClientEvents>(http, {
    cors: { origin, methods: ['GET', 'POST'] },
    maxHttpBufferSize: MAX_MESSAGE_BYTES,
    connectTimeout: 10_000, // for whoever opens a connection and says nothing
    // A phone that loses Wi-Fi says nothing: notice it within 12 s, not the default 45 s
    pingInterval: 4_000,
    pingTimeout: 8_000,
    connectionStateRecovery: {
      maxDisconnectionDuration: 2 * 60 * 1000, // 2 min
      skipMiddlewares: true,
    },
  });
  const rooms = new RoomManager(limits), visitors = new Visitors(limits);
  const tidy = setInterval(() => visitors.tidy(), 60_000);
  tidy.unref();
  io.on('connection', (socket) => registerHandlers(io, socket, { rooms, store, visitors, limits, behindProxy }));

  return {
    http, io, rooms, visitors,
    listen: (port: number | string) => new Promise<number>((res, rej) => {
      http.once('error', rej);
      http.listen(port, () => { http.off('error', rej); res((http.address() as AddressInfo).port); });
    }),
    /** Tells everybody, and does not wait long for whoever does not answer. */
    async close(): Promise<void> {
      clearInterval(tidy);
      rooms.destroy();
      await Promise.race([io.close(), new Promise((r) => setTimeout(r, 1000))]);
    },
  };
}
