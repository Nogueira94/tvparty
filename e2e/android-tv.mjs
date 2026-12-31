import * as L from './lib.mjs';
import * as A from './android.mjs';

/**
 * What only the app does, with the buttons of a real remote. Needs a device with the debug APK (see docs/android-tv.md):
 *   ANDROID_TV=emulator-5554 BASE_URL=http://localhost:3001 node e2e/android-tv.mjs
 */
if (!process.env.ANDROID_TV) { console.log('Say which device in ANDROID_TV'); process.exit(1); }
const online = (yes) => A.shell(`cmd connectivity airplane-mode ${yes ? 'disable' : 'enable'}`);
async function until(what, fn, ms = 12_000) {
  for (const end = Date.now() + ms; Date.now() < end; await L.wait(250)) if (await Promise.resolve(fn()).catch(() => false)) return L.ok(true, what);
  throw new Error(`timed out: ${what}`);
}
/** The page is replaced when Android ends it, so this one always asks again. */
const sees = (what, text, ms) => until(what, async () => (await A.page()).getByText(text).first().isVisible(), ms);

await L.scenario('Android TV app', async () => {
  online(true); A.shell('settings put system font_scale 1.3');

  // The sound stops when somebody leaves. Before the test holds the page: a page being tested always believes it is visible
  A.stop(); A.launch(); await L.wait(2500); A.remote('DPAD_CENTER'); await until('music', A.playing);
  A.remote('HOME'); await until('silence in the background', () => !A.playing()); A.launch(); await until('music again', A.playing);

  let tv = await L.openTV();
  const focus = () => tv.evaluate(() => (document.activeElement?.innerText ?? '').split('\n')[0]);
  const on = (text) => until(`focus on ${text}`, async () => (await focus()) === text);

  // The screen
  const size = await tv.evaluate(() => [innerWidth / innerHeight, parseFloat(getComputedStyle(document.documentElement).fontSize) * 120 / innerWidth]);
  L.ok(Math.abs(size[0] - 16 / 9) < 0.01 && Math.abs(size[1] - 1) < 0.01, `the stage fills the TV: ${size}`);
  await L.wait(1500); const cut = await L.audit(tv, 'title'); L.ok(!cut.length, `large letters in the system change nothing: ${cut}`);
  L.ok(A.shell('dumpsys window').split('\n').some((l) => /HoldScreenWindow|mHoldScreen/.test(l) && l.includes(A.APP)), 'the screen does not go to sleep');
  L.ok(await tv.evaluate(() => new AudioContext().state) === 'running', 'sound without touching anything');

  // The remote
  await on('Jogar'); A.remote('DPAD_CENTER'); await on('Quiz Battle');
  A.remote('BACK'); await on('Jogar'); A.remote('DPAD_CENTER'); await on('Quiz Battle');
  A.remote('DPAD_RIGHT', 'DPAD_RIGHT'); await on('Stop'); A.remote('BUTTON_A');
  const code = await L.roomCode(tv), bots = [await L.bot(code, 'Ana'), await L.bot(code, 'Rui')];
  await tv.getByRole('button', { name: 'Começar' }).and(tv.locator(':enabled')).waitFor();
  A.remote('BACK'); await tv.getByRole('dialog').waitFor(); L.ok(A.inFront(), 'Back asks before closing the room');
  A.remote('BACK'); await tv.getByRole('dialog').waitFor({ state: 'detached' });

  // Out and back in
  A.remote('HOME'); await until('Home leaves', () => !A.inFront());
  await L.wait(1500); A.launch(); await until('it comes back', () => A.inFront()); L.ok((await L.roomCode(tv)) === code, 'to the same room');

  // The internet goes away in the middle of the room, and the room is still there
  online(false); await tv.getByRole('alert').waitFor({ timeout: 40_000 });
  L.ok(await tv.getByTestId('room-code').count(), 'the room stays on screen without internet');
  online(true); await until('the same room, connected again', async () => !(await tv.getByRole('alert').count()) && (await L.roomCode(tv)) === code, 40_000);
  for (const b of bots) b.close();

  // Nothing else opens in here. Near the end: the test tool keeps waiting for the page that never came
  await tv.evaluate(() => { location.href = 'https://example.com/'; }); await L.wait(1500);
  L.ok((await tv.evaluate(() => location.pathname + document.querySelector('[data-testid=room-code]').textContent)) === `/tv${code}`, 'another address does not open');

  // Android ends the page to get memory back
  await (await tv.context().newCDPSession(tv)).send('Page.crash').catch(() => {});
  await sees('the page comes back by itself', 'Jogar', 20_000); L.ok(A.inFront(), 'and the app never closed');

  // Opened without internet
  A.stop(); online(false); await L.wait(2000);
  A.launch(); await sees('it says there is no signal', 'Sem sinal no bar', 40_000);
  tv = await A.page(); await on('Tentar agora'); A.remote('DPAD_DOWN', 'DPAD_CENTER'); await L.wait(1500); L.ok(await tv.getByText('Sem sinal no bar').isVisible(), 'trying again without internet stays there');
  online(true); await sees('it opens by itself when the internet is back', 'Jogar', 45_000);

  // And out
  tv = await A.page(); await on('Jogar'); A.remote('BACK'); await until('Back on the title leaves', () => !A.inFront());
  A.shell('settings put system font_scale 1.0');
});
