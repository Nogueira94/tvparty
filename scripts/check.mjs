/**
 * The whole pipeline:  pnpm check
 * Uses free ports and stops everything it started. Never touches `pnpm dev`.
 */
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const began = Date.now();
const secs = (from) => `${((Date.now() - from) / 1000).toFixed(0)} s`;
const servers = [];
const cache = mkdtempSync(join(tmpdir(), 'tvpg-vite-'));

function launch(cmd, args, { cwd = ROOT, env = {} } = {}) {
  const p = spawn(cmd, args, { cwd, env: { ...process.env, ...env }, stdio: ['ignore', 'pipe', 'pipe'] });
  p.text = '';
  for (const s of [p.stdout, p.stderr]) s.on('data', (d) => { p.text += d; });
  p.on('error', (e) => { p.text += e.message; });
  return p;
}

/** Runs a step to the end. `always` shows the output even when it passes. */
async function step(name, cmd, args, opts = {}) {
  const from = Date.now(), p = launch(cmd, args, opts);
  const code = await new Promise((res) => { p.on('close', res); p.on('error', () => res(1)); });
  console.log(`${code === 0 ? '✔' : '✖'} ${name} (${secs(from)})`);
  if (code !== 0 || opts.always) console.log(p.text.trim().replace(/^/gm, '    '));
  return code === 0;
}
const every = async (steps) => (await Promise.all(steps)).every(Boolean);

const freePort = () => new Promise((res, rej) => {
  const s = createServer().once('error', rej).listen(0, () => { const { port } = s.address(); s.close(() => res(port)); });
});

async function serve(name, url, ...cmd) {
  const p = launch(...cmd);
  servers.push(p);
  for (let i = 0; i < 100; i++) {
    if (p.exitCode !== null) break;
    if (await fetch(url).then((r) => r.ok, () => false)) return;
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error(`${name} did not start:\n${p.text}`);
}

async function cleanUp() {
  await Promise.all(servers.splice(0).map((p) => p.exitCode !== null || new Promise((res) => { p.on('close', res); p.kill(); setTimeout(() => p.kill('SIGKILL'), 3000).unref(); })));
  rmSync(cache, { recursive: true, force: true });
}
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => { void cleanUp().then(() => process.exit(130)); });

async function main() {
  if (!(await every([
    step('types', 'pnpm', ['typecheck']),
    step('production build', 'pnpm', ['build']),
    step('game rules', 'pnpm', ['test:unit']),
  ]))) return false;

  const [port, webPort] = [await freePort(), await freePort()];
  const BASE_URL = `http://localhost:${port}`, DEV_URL = `http://localhost:${webPort}`;
  await serve('production server', `${BASE_URL}/health`, process.execPath, ['dist/index.js'], { cwd: join(ROOT, 'apps/server'), env: { PORT: String(port), NODE_ENV: 'production' } });
  await serve('Vite', DEV_URL, process.execPath, ['node_modules/vite/bin/vite.js', '--port', String(webPort), '--strictPort'], { cwd: join(ROOT, 'apps/web'), env: { SERVER_URL: BASE_URL, VITE_CACHE_DIR: cache } });

  // The first Vite page is slow: loads it alone, before all the scenarios arrive at once
  if (!(await step('Vite warm-up', process.execPath, ['e2e/warm-up.mjs'], { env: { BASE_URL, DEV_URL } }))) return false;

  const pages = await Promise.all([['/', 200], ['/tv', 200], ['/join', 200], ['/join/ABCD', 200], ['/assets/missing.js', 404], ['/missing', 404]]
    .map(async ([path, want]) => ({ path, want, got: (await fetch(BASE_URL + path)).status })));
  const wrong = pages.filter((p) => p.got !== p.want);
  console.log(`${wrong.length ? '✖' : '✔'} production pages ${wrong.map((p) => `${p.path}: ${p.got}, expected ${p.want}`).join('; ')}`);

  const played = await every([
    step('protocol', process.execPath, ['test-games.mjs'], { env: { SERVER_URL: BASE_URL }, always: true }),
    step('browser', process.execPath, ['e2e/run.mjs'], { env: { BASE_URL, DEV_URL }, always: true }),
  ]);
  const crashed = servers.filter((p) => p.exitCode !== null);
  for (const p of crashed) console.log(`✖ a server crashed during the tests:\n${p.text}`);
  return played && !wrong.length && !crashed.length;
}

let ok = false;
try { ok = await main(); } catch (e) { console.log(`✖ ${e.message}`); } finally { await cleanUp(); }
console.log(`\n${ok ? 'All good' : 'Failed'} in ${secs(began)}`);
process.exit(ok ? 0 : 1);
