/**
 * Draws what the home screen of the TV shows, with the lettering and the mascot of the game:  node android-tv/art.mjs
 * The result is in the repository. Run it again only when the logo changes. Needs Edge, Chrome or Chromium.
 */
import { mkdirSync, readFileSync } from 'node:fs';
import { launch } from '../e2e/lib.mjs';

const root = new URL('..', import.meta.url), res = new URL('./src/main/res/', import.meta.url).pathname;
const data = (path, type) => `data:${type};base64,${readFileSync(new URL(path, root)).toString('base64')}`;
const FONT = data('apps/web/src/assets/jersey-10.woff2', 'font/woff2');
const caneco = (name, size, at) => `<i style="position:absolute;${at};width:${size}px;height:${size}px;background:url(${data(`mascot/sprites/strips/${name}.png`, 'image/png')}) 0 0/auto 100%;image-rendering:pixelated"></i>`;
/** The sign of Logo.tsx, without the bulbs: on the home screen each one would be half a pixel. */
const logo = (size) => `<b style="display:block;text-align:center;white-space:nowrap;font:400 ${size}px/1 'Jersey 10';letter-spacing:.01em"><span class="x" style="--side:#D93A72;color:#FFF4DC">TV PARTY</span><span class="x" style="--side:#E8820C;color:#FFB51F;font-size:1.32em;letter-spacing:.04em">GAMES</span></b>`;
const page = (body, background) => `<style>
  @font-face { font-family: 'Jersey 10'; src: url(${FONT}); size-adjust: 120%; }
  body { margin: 0; height: 100vh; overflow: hidden; position: relative; background: ${background}; font-synthesis: none; }
  .x { display: block; text-shadow: .045em 0 0 #1C0C33, -.045em 0 0 #1C0C33, 0 -.045em 0 #1C0C33, 0 .05em 0 var(--side), 0 .1em 0 var(--side), .045em .1em 0 #1C0C33, -.045em .1em 0 #1C0C33, 0 .15em 0 #1C0C33; }
</style>${body}`;
const wood = 'linear-gradient(#0000 82%, #1C0C33 82% 84%, #E8820C 84% 88%, #A8560A 88%)';

const banner = page(`<div style="position:absolute;left:12px;top:22px;width:180px">${logo(45)}</div>${caneco('waving', 144, 'right:-8px;bottom:22px')}`, `${wood}, #3A1D63`);
const icon = page(caneco('happy', 120, 'left:8px;top:-12px'), `${wood}, #3A1D63`);
// Android cuts the edges of this one in the shape it wants: what matters stays in the middle 66 of 108
const layer = page(caneco('happy', 80, 'left:19px;top:7px'), 'transparent');
const opening = page(`<div style="padding:8px 12px">${logo(64)}</div>`, 'transparent');

const jobs = [
  ['drawable-xhdpi/banner', banner, 320, 180, 1], ['drawable-xxxhdpi/banner', banner, 320, 180, 2],
  ['mipmap-xhdpi/icon', icon, 120, 120, 0.8], ['mipmap-xxxhdpi/icon', icon, 120, 120, 1.6],
  ['drawable-xxxhdpi/icon_front', layer, 108, 108, 4], ['drawable-xhdpi/opening_logo', opening, 310, 190, 2],
];
const browser = await launch();
for (const [name, html, width, height, deviceScaleFactor] of jobs) {
  const p = await (await browser.newContext({ viewport: { width, height }, deviceScaleFactor })).newPage();
  await p.setContent(html);
  await p.evaluate(() => document.fonts.ready);
  mkdirSync(`${res}${name.split('/')[0]}`, { recursive: true });
  await p.screenshot({ path: `${res}${name}.png`, omitBackground: true });
}
await browser.close();
console.log(`${jobs.length} images`);
