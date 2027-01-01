/** Tools for the browser tests: a TV, several phones and a layout inspector. */
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { chromium } from 'playwright-core';

const { io } = createRequire(new URL('../apps/web/package.json', import.meta.url))('socket.io-client');

export const BASE = process.env.BASE_URL ?? 'http://localhost:3001'; // production: a single server
export const DEV = process.env.DEV_URL ?? 'http://localhost:5173';   // Vite: allows building screens without playing
const SHOTS = new URL('./screenshots/', import.meta.url).pathname;
mkdirSync(SHOTS, { recursive: true });

export const FACES = ['Chef', 'Ninja', 'Rei', 'Unicórnio', 'Pirata', 'Dragão', 'Barman', 'Fantasma', 'Cogumelo'];
export const NAMES = ['Ana', 'Rui', 'Zé', 'Matilde', 'Tomás', 'Inês', 'Bruno', 'Carlota', 'Davi'];
const errors = [];
let browser;
let passed = 0;

export function ok(value, what) {
  if (!value) throw new Error(what);
  passed++;
}

/** Runs a scenario: closes everything at the end and fails if a page complained in the console. */
export async function scenario(name, run) {
  try {
    browser = await launch();
    await run();
    if (errors.length) throw new Error(`console errors:\n  ${[...new Set(errors)].join('\n  ')}`);
    console.log(`${name}: ${passed} checks`);
  } catch (e) {
    for (const [i, c] of (browser?.contexts() ?? []).entries()) {
      for (const p of c.pages()) await p.screenshot({ path: `${SHOTS}failure-${name.replace(/\W+/g, '-')}-${i}.png` }).catch(() => {});
    }
    console.log(`FAIL ${name}: ${e.stack ?? e}`);
    process.exitCode = 1;
  } finally {
    await browser?.close();
    process.exit();
  }
}

/** Uses BROWSER_CHANNEL, or the first one found: Edge, Chrome, the Chromium of Playwright. */
export async function launch() {
  const wanted = process.env.BROWSER_CHANNEL;
  let last;
  for (const channel of wanted ? [wanted] : ['msedge', 'chrome', undefined]) {
    try {
      return await chromium.launch({ ...(channel && channel !== 'chromium' ? { channel } : {}), args: ['--autoplay-policy=no-user-gesture-required'] });
    } catch (e) { last = e; }
  }
  throw last;
}

function watch(page, label) {
  page.setDefaultTimeout(12_000);
  page.on('pageerror', (e) => errors.push(`${label}: ${e.message}`));
  page.on('console', (m) => {
    const bad = m.type() === 'error' || (m.type() === 'warning' && !/Router Future|vibrate/.test(m.text()));
    // Reading the drawing and cutting the network are done by the tests, not by the game
    if (bad && !/willReadFrequently|ERR_INTERNET_DISCONNECTED|ERR_ADDRESS_UNREACHABLE/.test(m.text())) errors.push(`${label}: ${m.text().slice(0, 240)}`);
  });
}

export async function openPage({ w, h, touch = false, url, label, init }) {
  const context = await browser.newContext({ viewport: { width: w, height: h }, ...(touch ? { hasTouch: true, isMobile: true } : {}) });
  if (init) await context.addInitScript(init);
  const page = await context.newPage();
  // CPU_SLOWDOWN=4 plays on a machine four times slower, like the ones that run the pipeline
  if (process.env.CPU_SLOWDOWN) await (await context.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: +process.env.CPU_SLOWDOWN });
  watch(page, label);
  await page.goto(url);
  return page;
}

/** What scanning the QR code again does: another tab of the same browser. */
export async function scanAgain(phone, code, { init } = {}) {
  const page = await phone.context().newPage();
  if (init) await page.addInitScript(init);
  watch(page, `${phone.who} (new tab)`);
  await page.goto(`${BASE}/join/${code}`);
  page.who = phone.who;
  return page;
}

/** With ANDROID_TV=emulator-5554 the TV is the app, inside that device: any match can be played on it. */
export async function openTV(extra = {}) {
  if (!process.env.ANDROID_TV) return openPage({ w: 1280, h: 720, url: `${BASE}/`, label: 'TV', ...extra });
  const page = await (await import('./android.mjs')).openApp();
  watch(page, 'TV');
  return page;
}

export async function createRoom(tv, game) {
  await tv.getByRole('button', { name: 'Jogar' }).click();
  await tv.getByRole('button', { name: new RegExp(`^${game}`) }).click();
  return roomCode(tv);
}
export const roomCode = async (tv) => (await tv.getByTestId('room-code').textContent()).trim();

export async function phone(code, i, { w = 390, h = 844, name = NAMES[i] } = {}) {
  const p = await openPage({ w, h, touch: true, url: `${BASE}/join/${code}`, label: name });
  await p.getByLabel('Seu nome').fill(name);
  await p.getByRole('radio', { name: FACES[i % FACES.length] }).click();
  await p.getByRole('button', { name: 'Entrar' }).click();
  await p.getByText('Você está no balcão').or(p.getByText('Você chegou no meio')).waitFor();
  p.who = name;
  return p;
}
export const phones = (code, n) => Promise.all(Array.from({ length: n }, (_, i) => phone(code, i)));

/** A player without a screen, to fill the room. */
export async function bot(code, name) {
  const s = io(BASE, { transports: ['websocket'], forceNew: true });
  const r = await new Promise((res) => s.emit('room:join', { code, name, avatarId: 'beer' }, res));
  if (!r.ok) throw new Error(r.error);
  return s;
}

export const shot = (page, name) => page.screenshot({ path: `${SHOTS}${name}.png` });
export const start = (tv) => tv.getByRole('button', { name: 'Começar' }).click();
export const next = (tv) => tv.getByRole('button', { name: 'Próxima' }).click();
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** The first page where the text shows up. */
export async function whoSees(pages, text, ms = 12_000) {
  for (const end = Date.now() + ms; Date.now() < end; await wait(100)) {
    for (const p of pages) if (await p.getByText(text).first().isVisible()) return p;
  }
  throw new Error(`nobody saw ${text}`);
}

/**
 * Remembers every text matching the patterns, however briefly it shows. A screenshot can take longer
 * than the message on the screen, so looking for it afterwards is not reliable.
 */
export async function recorder(page, patterns) {
  await page.evaluate((sources) => {
    const list = sources.map((s) => new RegExp(s));
    window.__seen = new Set();
    setInterval(() => { const text = document.body.innerText; for (const re of list) { const m = re.exec(text); if (m) window.__seen.add(m[0]); } }, 60);
  }, patterns.map((p) => p.source));
  return {
    seen: (text) => page.evaluate((t) => window.__seen.has(t), text),
    until: (text, timeout = 12_000) => page.waitForFunction((t) => window.__seen.has(t), text, { timeout }),
    clear: () => page.evaluate(() => window.__seen.clear()),
  };
}

/** Looks for cut-off text, things outside the screen and, on the TV, text too small for the couch. */
export const audit = (page, label) => page.evaluate((label) => {
  const W = innerWidth, H = innerHeight, out = [];
  const tv = document.documentElement.classList.contains('tv');
  for (const e of document.querySelectorAll('button,input,h1,h2,h3,p,span,li,div,b')) {
    const r = e.getBoundingClientRect(), s = getComputedStyle(e);
    if (r.width <= 2 || r.height <= 2 || s.visibility === 'hidden' || +s.opacity < 0.05 || e.closest('[aria-hidden=true]')) continue;
    const own = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if (!own && !/BUTTON|INPUT/.test(e.tagName)) continue;
    let scroll = false, box = null;
    for (let p = e.parentElement; p; p = p.parentElement) {
      const o = getComputedStyle(p).overflowY;
      if (/auto|scroll/.test(o)) scroll = true;
      if (!box && o === 'hidden' && p !== document.body && p !== document.documentElement) box = p.getBoundingClientRect();
    }
    const text = (e.innerText || e.placeholder || e.getAttribute('aria-label') || '').slice(0, 40).replace(/\n/g, '/');
    const lim = box ?? { left: 0, top: 0, right: W, bottom: H };
    if (!scroll && (r.left < lim.left - 1 || r.top < lim.top - 1 || r.right > lim.right + 1 || r.bottom > lim.bottom + 1)) out.push(`${label}: off screen "${text}"`);
    if (own && e.scrollWidth > e.clientWidth + 2 && e.clientWidth > 0 && s.display !== 'inline' && !String(e.className).includes('truncate')) out.push(`${label}: cut off "${text}"`);
    if (tv && own && parseFloat(s.fontSize) < (W / 120) * 1.2) out.push(`${label}: text too small "${text}"`);
  }
  // Buttons and headings must not overlap
  const solid = [...document.querySelectorAll('button,h1,h2,input')].filter((e) => e.offsetParent && !e.closest('[aria-hidden=true]')).map((e) => [e, e.getBoundingClientRect()]);
  for (const [i, [a, x]] of solid.entries()) for (const [b, y] of solid.slice(i + 1)) {
    if (a.contains(b) || b.contains(a)) continue;
    const over = Math.min(x.right, y.right) - Math.max(x.left, y.left), down = Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top);
    if (over > 4 && down > 4 && document.elementsFromPoint(Math.max(x.left, y.left) + over / 2, Math.max(x.top, y.top) + down / 2).includes(a)) out.push(`${label}: overlapping "${a.innerText?.slice(0, 20)}" and "${b.innerText?.slice(0, 20)}"`);
  }
  // With the keyboard open there is little room left: words must not end up over other words or over a button
  if (!tv && H < 384) {
    const range = document.createRange(), words = [], s = (e) => getComputedStyle(e).overflowX;
    for (const e of document.querySelectorAll('h1,h2,p,span,b,button,input')) {
      const scrolls = (p) => p && (/auto|scroll/.test(getComputedStyle(p).overflowY) || scrolls(p.parentElement));
      if (!e.offsetParent || e.closest('[aria-hidden=true]') || scrolls(e)) continue;
      const nodes = [...e.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim());
      if (/BUTTON|INPUT/.test(e.tagName)) words.push([e, e.getBoundingClientRect()]);
      else for (const n of nodes) { range.selectNodeContents(n); for (const r of range.getClientRects()) { const box = e.getBoundingClientRect(); words.push([e, { left: r.left, top: r.top, bottom: r.bottom, right: s(e) === 'hidden' ? Math.min(r.right, box.right) : r.right }]); } }
    }
    for (const [i, [a, x]] of words.entries()) for (const [b, y] of words.slice(i + 1)) {
      if (a.contains(b) || b.contains(a)) continue;
      const over = Math.min(x.right, y.right) - Math.max(x.left, y.left), down = Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top), name = (e) => (e.innerText || e.placeholder || e.getAttribute('aria-label') || '').slice(0, 24);
      if (over > 4 && down > 7) out.push(`${label}: "${name(a)}" is over "${name(b)}"`);
    }
  }
  return [...new Set(out)];
}, label);
