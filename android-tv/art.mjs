/**
 * Draws what the home screen of the TV shows, with the lettering and the mascot of the game:  node android-tv/art.mjs
 * The result is in the repository. Run it again only when the logo changes. Needs Edge, Chrome or Chromium.
 */
import { mkdirSync, readFileSync } from 'node:fs';
import { launch } from '../e2e/lib.mjs';

const root = new URL('..', import.meta.url), res = new URL('./src/main/res/', import.meta.url).pathname;
const data = (path, type) => `data:${type};base64,${readFileSync(new URL(path, root)).toString('base64')}`;
const FONT = data('apps/web/src/assets/jersey-10.woff2', 'font/woff2');
const INK = '#1C0C33', FOAM = ['#FFF4DC', '#D93A72'], BEER = ['#FFB51F', '#E8820C']; // letters and their side

const caneco = (name, frame, size, at) => `<i style="position:absolute;${at};width:${size}px;height:${size}px;background:url(${data(`mascot/sprites/strips/${name}.png`, 'image/png')}) -${frame * size}px 0/auto 100%;image-rendering:pixelated"></i>`;
const word = (text, size, [color, side], at) => `<b class="x" style="--side:${side};color:${color};font-size:${size}px;position:absolute;${at}">${text}</b>`;

/** Rays behind the mascot and the counter it stands on, on a grid of 8 pixels: smooth lines would look like another game. */
const scene = (w, h, [cx, cy], counter) => `<canvas width="${w / 8}" height="${h / 8}" style="position:absolute;inset:0;width:${w}px;height:${h}px;image-rendering:pixelated"></canvas><script>{
  const canvas = document.currentScript.previousSibling, g = canvas.getContext('2d'), { width, height } = canvas;
  const dot = (color, x, y, w = 1, h = 1) => { g.fillStyle = color; g.fillRect(x, y, w, h); };
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const dx = x + .5 - ${cx / 8}, dy = y + .5 - ${cy / 8}, ray = (Math.atan2(dy, dx) * 180 / Math.PI + 367.5) % 30 < 15, far = Math.hypot(dx, dy) / width;
    dot((ray ? ['#8A4FD0', '#6B3FB0', '#54309A'] : ['#6B3FB0', '#4A2580', '#3A1D63'])[far < .36 ? 0 : far < .6 ? 1 : 2], x, y);
  }
  const top = ${counter / 8};
  dot('${INK}', 0, top, width, 1); dot('#FFC861', 0, top + 1, width, 2); dot('#E8820C', 0, top + 3, width, 2); dot('#A8560A', 0, top + 5, width, height);
  for (let x = 6; x < width; x += 16) dot('#8A4408', x, top + 6, 1, height);
}</script>`;

const around = [[-1, 0], [1, 0], [0, -1], [-1, -1], [1, -1], [-1, 1.8], [1, 1.8], [-1, 3], [1, 3], [0, 3]].map(([x, y]) => `${x * 0.06}em ${y * 0.06}em 0 ${INK}`);
const page = (body) => `<style>
  @font-face { font-family: 'Jersey 10'; src: url(${FONT}); size-adjust: 120%; }
  body { margin: 0; height: 100vh; overflow: hidden; position: relative; font-synthesis: none; }
  .x { text-align: center; white-space: nowrap; font: 400 10px/1 'Jersey 10'; letter-spacing: .02em; text-shadow: 0 .06em 0 var(--side), 0 .11em 0 var(--side), ${around.join()}; }
</style>${body}`;

// Fire TV builds its tile from this one, and only finds it in a "drawable" folder. It has to say the name by itself
const icon = scene(512, 512, [256, 290], 376) + caneco('victory', 1, 400, 'left:56px;bottom:98px')
  + word('TV PARTY', 116, FOAM, 'inset:18px 0 auto') + word('GAMES', 124, BEER, 'inset:auto 0 12px');
// Google TV and Android TV show this one
const banner = scene(640, 360, [490, 200], 304) + caneco('holding_trophy', 3, 320, 'right:-18px;bottom:24px')
  + word('TV PARTY', 98, FOAM, 'left:26px;top:62px') + word('GAMES', 130, BEER, 'left:26px;top:152px');
const opening = `<div style="position:absolute;inset:0">${word('TV PARTY', 64, FOAM, 'inset:8px 0 auto')}${word('GAMES', 84, BEER, 'inset:72px 0 auto')}</div>`;

const jobs = [['drawable-xhdpi/icon', icon, 512, 512, 1], ['drawable-xhdpi/banner', banner, 640, 360, 0.5], ['drawable-xxxhdpi/banner', banner, 640, 360, 1], ['drawable-xhdpi/opening_logo', opening, 310, 190, 2]];
const browser = await launch();
for (const [name, html, width, height, deviceScaleFactor] of jobs) {
  const p = await (await browser.newContext({ viewport: { width, height }, deviceScaleFactor })).newPage();
  await p.setContent(page(html));
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(200);
  mkdirSync(`${res}${name.split('/')[0]}`, { recursive: true });
  await p.screenshot({ path: `${res}${name}.png`, omitBackground: true });
}
await browser.close();
console.log(`${jobs.length} images`);
