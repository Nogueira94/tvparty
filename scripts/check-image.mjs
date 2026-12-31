/**
 * The container, tried the two ways it is used:  node scripts/check-image.mjs
 * At home (every game is played against it) and on a server, behind Caddy with HTTPS.
 * Uses free ports and names of its own, and removes everything it created. Needs Docker.
 */
import { execFile } from 'node:child_process';
import { request } from 'node:https';
import { createRequire } from 'node:module';
import { createServer } from 'node:net';
import { fileURLToPath } from 'node:url';

const { io } = createRequire(new URL('../apps/web/package.json', import.meta.url))('socket.io-client');
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const NAME = `tvpg-check-${process.pid}`, IMAGE = `${NAME}:image`;
const began = Date.now();
const secs = (from) => `${((Date.now() - from) / 1000).toFixed(0)} s`;

/** Runs something to the end; the output comes back whatever happens. */
const run = (cmd, args, env = {}) => new Promise((res) => {
  execFile(cmd, args, { cwd: ROOT, env: { ...process.env, ...env }, maxBuffer: 64e6 }, (e, out, err) => res({ ok: !e, text: `${out}${err}`.trim() }));
});
const docker = (...args) => run('docker', args);
function must(value, what) { if (!value) throw new Error(what); }

async function step(name, fn) {
  const from = Date.now();
  try {
    const note = await fn();
    console.log(`✔ ${name}${note ? `: ${note}` : ''} (${secs(from)})`);
    return true;
  } catch (e) {
    console.log(`✖ ${name} (${secs(from)})\n${String(e.message).split('\n').slice(-40).join('\n').replace(/^/gm, '    ')}`);
    return false;
  }
}

const freePort = () => new Promise((res, rej) => {
  const s = createServer().once('error', rej).listen(0, () => { const { port } = s.address(); s.close(() => res(port)); });
});

/** One way of putting the containers up, with everything needed to look inside and take them down. */
function stack(kind, files, env) {
  const name = `${NAME}-${kind}`, all = { IMAGE, LAN_IP: '10.1.2.3', ...env };
  const compose = (...args) => run('docker', ['compose', '-p', name, ...files.flatMap((f) => ['-f', f]), ...(env.DOMAIN ? ['--profile', 'caddy'] : []), ...args], all);
  return {
    compose,
    async up() { const r = await compose('up', '--detach', '--no-build', '--wait'); if (!r.ok) throw new Error(`${r.text}\n${(await compose('logs')).text}`); },
    inside: (...args) => compose('exec', '-T', 'app', ...args),
    down: () => compose('down', '--volumes', '--timeout', '3'),
  };
}

/** Opens a room as a TV would and returns what the server says to it. */
const openRoom = (url) => new Promise((res, rej) => {
  const s = io(url, { transports: ['websocket'], rejectUnauthorized: false, reconnection: false });
  const fail = (why) => { s.disconnect(); rej(new Error(why)); };
  const late = setTimeout(() => fail('no answer over WebSocket'), 8000);
  s.on('connect_error', (e) => { clearTimeout(late); fail(`WebSocket: ${e.message}`); });
  s.on('room:sync', (sync) => { clearTimeout(late); s.disconnect(); res(sync); });
  s.emit('room:create', { hostName: 'TV', hostAvatarId: 'beer' }, () => {});
});

/** Tries wrong codes, each time saying it is somebody else. Returns how many the server looked up. */
async function guess(url, times) {
  const tries = Array.from({ length: times }, (_, i) => new Promise((res, rej) => {
    const s = io(url, { transports: ['websocket'], rejectUnauthorized: false, reconnection: false, forceNew: true, extraHeaders: { 'x-forwarded-for': `10.0.0.${i}` } });
    s.on('connect_error', rej); s.timeout(8000).emit('room:join', { code: `X${i}`, name: 'x', avatarId: 'beer' }, (e, r) => { s.disconnect(); if (e) rej(e); else res(/Não encontrei/.test(r.error)); });
  }));
  return (await Promise.all(tries)).filter(Boolean).length;
}

const get = (port, path) => new Promise((res, rej) => {
  request({ host: 'localhost', port, path, rejectUnauthorized: false, servername: 'localhost', headers: { 'accept-encoding': 'gzip' } }, (r) => {
    let size = 0; r.on('data', (d) => { size += d.length; }); r.on('end', () => res({ status: r.statusCode, coding: r.headers['content-encoding'], size }));
  }).on('error', rej).end();
});

const home = stack('home', ['compose.yaml', 'compose.override.yaml'], { PORT: String(await freePort()) });
const homeUrl = async () => `http://localhost:${/:(\d+)\s*$/.exec((await home.compose('port', 'app', '8080')).text)?.[1]}`;
const webPort = await freePort(), tlsPort = await freePort(), appPort = await freePort();
const server = stack('public', ['compose.yaml', 'compose.public.yaml'], { DOMAIN: 'localhost', PORT: String(appPort), HTTP_PORT: String(webPort), HTTPS_PORT: String(tlsPort) });

async function atHome() {
  if (!(await step('at home: starts', () => home.up()))) return false;
  const url = await homeUrl();
  const looked = await step('at home: locked down, and nothing extra inside', async () => {
    must((await home.inside('id', '-u')).text === '1000', 'the game must not run as root');
    must(!(await home.inside('touch', '/app/apps/server/x')).ok, 'the disk must be read-only');
    const files = (await home.inside('find', '/app', '-not', '-path', '*/node_modules/*', '-type', 'f')).text;
    must(!/\.env|\.ts$|\.test\.|\.map$/m.test(files), `files that should not be there:\n${files}`);
    for (const [path, want] of [['/', 200], ['/tv', 200], ['/join/ABCD', 200], ['/health', 200], ['/missing', 404]]) {
      const { status } = await fetch(url + path); must(status === want, `${path}: ${status}, expected ${want}`);
    }
    must((await openRoom(url)).lanIp === '10.1.2.3', 'the QR code needs the address of the machine');
  });
  const played = await step('at home: every game, over the network', async () => {
    const r = await run(process.execPath, ['test-games.mjs'], { SERVER_URL: url }); must(r.ok, r.text); return r.text.split('\n').pop();
  });
  const stopped = await step('at home: stops when asked', async () => {
    const log = (await home.compose('logs', 'app')).text; must(!/error/i.test(log), log);
    const from = Date.now(); await home.compose('stop'); must(Date.now() - from < 6000, `took ${secs(from)}`);
    const code = (await docker('inspect', '--format', '{{.State.ExitCode}} {{.State.OOMKilled}}', (await home.compose('ps', '--all', '--quiet', 'app')).text)).text;
    must(code === '0 false', `ended with ${code}`);
  });
  return looked && played && stopped;
}

async function onServer() {
  if (!(await step('on a server: starts with Caddy', () => server.up()))) return false;
  return step('on a server: HTTPS, compression, WebSocket, and no other way in', async () => {
    let page; for (let i = 0; i < 40 && page?.status !== 200; i++) { page = await get(tlsPort, '/').catch(() => null); if (page?.status !== 200) await new Promise((r) => setTimeout(r, 250)); }
    must(page?.status === 200, `https://localhost: ${page?.status ?? 'no answer'}\n${(await server.compose('logs', 'caddy')).text}`);
    const html = await fetch(`http://127.0.0.1:${appPort}/`).then((r) => r.text()), script = /src="(\/assets\/[^"]+\.js)"/.exec(html)[1];
    const js = await get(tlsPort, script); must(js.coding === 'gzip', 'the site must be compressed');
    must((await openRoom(`https://localhost:${tlsPort}`)).lanIp === null, 'nobody needs to know the private address');
    // Caddy says who is really there, so lying about it is no use. Another proxy is believed the same way
    const lied = await guess(`https://localhost:${tlsPort}`, 40); must(lied >= 30 && lied <= 32, `${lied} wrong codes from one visitor`);
    const each = await guess(`http://127.0.0.1:${appPort}`, 40); must(each === 40, `each visitor has a limit of their own: ${each} of 40`);
    must((await server.compose('port', 'app', '8080')).text.startsWith('127.0.0.1:'), 'only the proxy may reach the game');
    return `${Math.round(js.size / 1024)} KB of JavaScript`;
  });
}

async function cleanUp() {
  await Promise.all([home.down(), server.down()]);
  await docker('image', 'rm', '--force', IMAGE);
}
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => { void cleanUp().then(() => process.exit(130)); });

let ok = false;
try {
  const build = (platform, ...args) => docker('build', '--platform', platform, ...args, '.').then((r) => { must(r.ok, r.text); });
  const here = `linux/${process.arch === 'arm64' ? 'arm64' : 'amd64'}`, there = here.endsWith('arm64') ? 'linux/amd64' : 'linux/arm64';
  ok = await step(`image for ${here}`, async () => {
    await build(here, '--tag', IMAGE);
    return `${Math.round((await docker('inspect', '--format', '{{.Size}}', IMAGE)).text / 1e6)} MB`;
  }) && (await Promise.all([step(`image for ${there}`, () => build(there)), atHome(), onServer()])).every(Boolean);
} catch (e) { console.log(`✖ ${e.message}`); } finally { await cleanUp(); }
console.log(`\n${ok ? 'All good' : 'Failed'} in ${secs(began)}`);
process.exit(ok ? 0 : 1);
