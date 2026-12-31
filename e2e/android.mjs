/** The app of the TV in an Android device or emulator, driven like a browser page. Needs the debug APK installed. */
import { execFileSync } from 'node:child_process';
import { homedir } from 'node:os';
import { _android as android } from 'playwright-core';

const SDK = process.env.ANDROID_HOME ?? `${homedir()}/Library/Android/sdk`, SERIAL = process.env.ANDROID_TV;
export const APP = 'fun.tvparty.tv.debug';
export const adb = (...args) => execFileSync(`${SDK}/platform-tools/adb`, ['-s', SERIAL, ...args], { encoding: 'utf8', maxBuffer: 64e6 });
export const shell = (command) => adb('shell', command).trim();

/** Opens it the way the home screen of a TV does. */
export const launch = () => shell(`am start -W -a android.intent.action.MAIN -c android.intent.category.LEANBACK_LAUNCHER -n ${APP}/fun.tvparty.tv.MainActivity`);
export const stop = () => shell(`am force-stop ${APP}`);
/** The buttons of a real remote: DPAD_CENTER, DPAD_LEFT, BACK, HOME… */
export const remote = (...keys) => { for (const k of keys) shell(`input keyevent KEYCODE_${k}`); };
/** Is the app what is on the screen? */
export const inFront = () => shell('dumpsys activity activities').split('\n').some((l) => /(topResumedActivity|ResumedActivity)/.test(l) && l.includes(APP));
/** Is there any sound coming out? */
export const playing = () => /AudioPlaybackConfiguration.*state:started/.test(shell('dumpsys audio'));

let device;
/** The page inside the app right now. Connects again every time, because the old connection never sees a new page. */
export async function page() {
  await device?.close().catch(() => {});
  device = (await android.devices({ omitDriverInstall: true })).find((d) => d.serial() === SERIAL);
  if (!device) throw new Error(`no device called ${SERIAL}`);
  return (await device.webView({ pkg: APP }, { timeout: 15_000 })).page();
}

export async function openApp() {
  stop();
  shell('settings put secure immersive_mode_confirmations confirmed'); // a notice for phones: a TV has no bars to hide
  launch();
  const p = await page();
  await p.getByRole('button', { name: 'Jogar' }).waitFor({ timeout: 20_000 });
  return p;
}
