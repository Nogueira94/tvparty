import express from 'express';
import { existsSync } from 'node:fs';
import { createServer } from 'http';
import { fileURLToPath } from 'node:url';
import { Server } from 'socket.io';
import cors from 'cors';
import type { ClientToServerEvents, ServerToClientEvents } from '@tv-party-games/shared';
import { RoomManager } from './engine/room-manager.js';
import { registerHandlers } from './socket/handlers.js';
import { decks } from './content/decks.js';
import { ContentStore } from './content/store.js';

const PORT = process.env['PORT'] ?? 3001;
const CLIENT_ORIGIN = process.env['CLIENT_ORIGIN'] ?? 'http://localhost:5173';

const app = express();
app.use(cors({ origin: CLIENT_ORIGIN }));
app.use(express.json());

// Health check
app.get('/health', (_req, res) => {
  res.json({ ok: true, service: 'tv-party-games-server' });
});

// In production one server does it all: `pnpm build` leaves the site next door
const site = fileURLToPath(new URL('../../web/dist/', import.meta.url));
if (process.env['NODE_ENV'] === 'production' && existsSync(site)) {
  app.use('/assets', express.static(`${site}assets`, { immutable: true, maxAge: '1y' }));
  app.use(express.static(site));
  // /tv, /join and /join/ABCD are all the same page
  app.get(/^\/(tv|join(\/[^/]*)?)?\/?$/, (_req, res) => res.sendFile('index.html', { root: site }));
}

const httpServer = createServer(app);

const io = new Server<ClientToServerEvents, ServerToClientEvents>(httpServer, {
  cors: {
    origin: CLIENT_ORIGIN,
    methods: ['GET', 'POST'],
  },
  // A phone that loses Wi-Fi says nothing: notice it within 12 s, not the default 45 s
  pingInterval: 4_000,
  pingTimeout: 8_000,
  connectionStateRecovery: {
    maxDisconnectionDuration: 2 * 60 * 1000, // 2 min
    skipMiddlewares: true,
  },
});

const roomManager = new RoomManager();

// Without CONTENT_STORE there is only the starter set. Either way the server does not wait
const store = new ContentStore({ decks, module: process.env['CONTENT_STORE'], cache: process.env['CONTENT_CACHE'] });
void store.start();

io.on('connection', (socket) => {
  console.log(`[socket] connected: ${socket.id}`);
  registerHandlers(io, socket, roomManager, store);
});

httpServer.listen(PORT, () => {
  console.log(`\n🎮 TV Party Games — Server running on http://localhost:${PORT}\n`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  roomManager.destroy();
  // Closes every socket and the HTTP server, and writes down the matches that were cut short.
  // Neither open connections nor a slow database may hold us back
  void Promise.all([Promise.race([io.close(), new Promise((r) => setTimeout(r, 1000))]), store.close()]).then(() => process.exit(0));
  setTimeout(() => process.exit(0), 3000);
});
