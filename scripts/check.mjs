/**
 * The whole pipeline:  pnpm check
 * Uses free ports and stops everything it started. Never touches `pnpm dev`.
 */
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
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
  await serve('production server', `${BASE_URL}/health`, process.execPath, ['dist/index.js'], { cwd: join(ROOT, 'apps/server'), env: { PORT: String(port), NODE_ENV: 'production', MAX_ROOMS_PER_ADDRESS: '300', CONTENT_STORE: join(ROOT, 'scripts/flaky-store.mjs'), CONTENT_CACHE: join(cache, 'content.json'), FLAKY_LOG: join(cache, 'matches') } });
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
  // An error no longer brings the server down, so it has to be looked for
  const errors = servers[0].text.split('\n').filter((line) => line.includes('[error]'));
  if (errors.length) console.log(`✖ errors in the server during the tests:\n    ${errors.slice(0, 20).join('\n    ')}`);
  return played && !wrong.length && !crashed.length && !errors.length && await matchesSaved();
}

/** The content store of these tests fails on purpose (flaky-store.mjs). The matches must have reached it anyway. */
async function matchesSaved() {
  const p = servers.shift(); // the production server: on its way out it writes down what is left
  await new Promise((res) => { p.on('close', res); p.kill(); });
  const list = readFileSync(join(cache, 'matches'), 'utf8').trim().split('\n').map((line) => JSON.parse(line));
  const games = (fit) => new Set(list.filter(fit).map((m) => m.game)).size;
  const problems = [
    new Set(list.map((m) => m.id)).size === list.length || 'a match was saved twice',
    games(() => true) === 12 || `matches of ${games(() => true)} games, expected 12`,
    games((m) => m.played.length) === 6 || `${games((m) => m.played.length)} games said what was played, expected 6`,
    list.some((m) => m.finished) || 'no match got to the end',
    list.some((m) => m.tv) || 'no TV said who it is',
    /from the store: quiz-battle 60, profile starter set/.test(p.text) || 'the content of the store was not used',
  ].filter((x) => x !== true);
  console.log(`${problems.length ? '✖' : '✔'} content store that fails on purpose: ${list.length} matches saved${problems.map((x) => `\n    ${x}`).join('')}`);
  return !problems.length;
}

let ok = false;
try { ok = await main(); } catch (e) { console.log(`✖ ${e.message}`); } finally { await cleanUp(); }
console.log(`\n${ok ? 'All good' : 'Failed'} in ${secs(began)}`);
process.exit(ok ? 0 : 1);
