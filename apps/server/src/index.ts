import express from 'express';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import { decks } from './content/decks.js';
import { ContentStore } from './content/store.js';
import { report } from './log.js';
import { createGameServer } from './server.js';
import { LIMITS } from './socket/limits.js';

const PORT = process.env['PORT'] ?? 3001;
const CLIENT_ORIGIN = process.env['CLIENT_ORIGIN'] ?? 'http://localhost:5173';

/** A whole number above zero, or what was there before. */
const count = (name: string, otherwise: number) => {
  const n = Number(process.env[name]);
  return Number.isInteger(n) && n > 0 ? n : otherwise;
};

const app = express();
app.disable('x-powered-by');
app.use((_req, res, next) => { res.setHeader('X-Content-Type-Options', 'nosniff'); next(); });
app.use(cors({ origin: CLIENT_ORIGIN }));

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

// Without CONTENT_STORE there is only the starter set. Either way the server does not wait
const store = new ContentStore({ decks, module: process.env['CONTENT_STORE'], cache: process.env['CONTENT_CACHE'] });
void store.start();

const server = createGameServer({
  store,
  site: app,
  origin: CLIENT_ORIGIN,
  behindProxy: process.env['TRUST_PROXY'] === '1',
  limits: { rooms: count('MAX_ROOMS', LIMITS.rooms), roomsPerAddress: count('MAX_ROOMS_PER_ADDRESS', LIMITS.roomsPerAddress) },
});

server.listen(PORT).then(
  (port) => {
    console.log(`\n🎮 TV Party Games — Server running on http://localhost:${port}\n`);
    // The last net. Every known door has its own (handlers, clock of the games, store): what still gets here comes
    // from somewhere unexpected, and ending every match of every room would not make it better
    process.on('uncaughtException', (e) => report('nobody caught this', e));
    process.on('unhandledRejection', (e) => report('nobody caught this', e));
  },
  (e: Error) => { console.error(`Could not start: ${e.message}`); process.exit(1); },
);

// Graceful shutdown
process.on('SIGTERM', () => {
  // The matches that were cut short are written down. Neither open connections nor a slow database may hold us back
  void Promise.all([server.close(), store.close()]).then(() => process.exit(0));
  setTimeout(() => process.exit(0), 3000);
});
