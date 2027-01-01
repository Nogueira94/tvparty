/** Runs the browser scenarios in parallel:  node e2e/run.mjs [filter] */
import { spawn } from 'node:child_process';
import { availableParallelism } from 'node:os';

const JOBS = [
  // The slowest first
  ['three-clues.mjs', 'group'], ['sleeping-village.mjs'], ['sleeping-village.mjs', 'five'], ['order-up.mjs', 'shifts'], ['powder-keg.mjs', 'pairs'], ['powder-keg.mjs', 'trios'], ['stop.mjs', 'match'], ['stop.mjs', 'judging'], ['stop.mjs', 'final'], ['hot-or-cold.mjs', 'individual'], ['last-call.mjs', 'match'], ['audio.mjs', 'songs'], ['order-up.mjs', 'together'], ['order-up.mjs', 'rivals'], ['three-clues.mjs', 'individual'], ['napkin-draw.mjs', 'individual'], ['napkin-draw.mjs', 'group'], ['classics.mjs', 'profile'],
  ...['1280x720', '1920x1080'].flatMap((size) => [1, 2, 3, 4].map((k) => ['screens.mjs', 'tv', size, `${k}/4`])), ['classics.mjs', 'detective'], ['remote-control.mjs'], ['last-call.mjs', 'gestures'], ['powder-keg.mjs', 'modules'], ['last-call.mjs', 'group'], ['hot-or-cold.mjs', 'group'], ['audio.mjs', 'effects'],
  ...['320x568', '390x844', '844x390'].flatMap((size) => [1, 2].map((k) => ['screens.mjs', 'phone', size, `${k}/2`])),
  ...['360x330', '320x300', '667x200'].map((size) => ['screens.mjs', 'phone', size, '1/1', 'keyboard']), ['classics.mjs', 'code-breaker'], ['classics.mjs', 'quiz'], ['reconnection.mjs'], ['same-phone.mjs'], ['doors.mjs'],
].filter((j) => j.join(' ').includes(process.argv[2] ?? ''));

// Half of the cores: a browser that is too slow raises false alarms
const slots = Math.max(2, Math.min(5, Math.floor(availableParallelism() / 2)));
const began = Date.now();
let failed = 0;
async function worker() {
  for (let job; (job = JOBS.shift());) {
    const [file, ...args] = job;
    const from = Date.now();
    const [code, out] = await new Promise((res) => {
      const p = spawn(process.execPath, [new URL(file, import.meta.url).pathname, ...args], { stdio: ['ignore', 'pipe', 'pipe'] });
      let text = '';
      p.stdout.on('data', (d) => { text += d; }); p.stderr.on('data', (d) => { text += d; });
      const limit = setTimeout(() => { text += '\nFAIL: took over 150 s'; p.kill(); }, 150_000);
      p.on('close', (c) => { clearTimeout(limit); res([c, text]); });
    });
    if (code !== 0) failed++;
    console.log(`${code === 0 ? 'ok    ' : 'FAIL  '}${out.trim()} (${Math.round((Date.now() - from) / 1000)} s)`);
  }
}
const total = JOBS.length;
await Promise.all(Array.from({ length: slots }, worker));
console.log(`\n${total - failed}/${total} passed in ${Math.round((Date.now() - began) / 1000)} s`);
process.exit(failed || !total ? 1 : 0);
