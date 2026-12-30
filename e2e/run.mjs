/** Roda os cenários de navegador em paralelo:  node e2e/run.mjs [filtro] */
import { spawn } from 'node:child_process';
import { availableParallelism } from 'node:os';

const JOBS = [
  // Os mais demorados primeiro
  ['tres-pistas.mjs', 'grupo'], ['aldeia-dorme.mjs'], ['sai-um-chope.mjs', 'turnos'], ['ta-quente.mjs', 'individual'], ['saideira.mjs', 'partida'], ['audio.mjs', 'musicas'], ['sai-um-chope.mjs', 'junto'], ['sai-um-chope.mjs', 'rivais'], ['tres-pistas.mjs', 'individual'], ['guardanapo.mjs', 'individual'], ['guardanapo.mjs', 'grupo'], ['classicos.mjs', 'perfil'],
  ...['1280x720', '1920x1080'].flatMap((size) => [1, 2, 3, 4].map((k) => ['telas.mjs', 'tv', size, `${k}/4`])), ['classicos.mjs', 'detetive'], ['controle-remoto.mjs'], ['saideira.mjs', 'gestos'], ['saideira.mjs', 'grupo'], ['ta-quente.mjs', 'grupo'], ['audio.mjs', 'efeitos'],
  ...['320x568', '390x844', '844x390'].flatMap((size) => [1, 2].map((k) => ['telas.mjs', 'celular', size, `${k}/2`])),
  ['classicos.mjs', 'mega'], ['classicos.mjs', 'quiz'], ['reconexao.mjs'],
].filter((j) => j.join(' ').includes(process.argv[2] ?? ''));

// Metade dos núcleos: navegador lento demais dá alarme falso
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
      const limit = setTimeout(() => { text += '\nFALHOU: passou de 150 s'; p.kill(); }, 150_000);
      p.on('close', (c) => { clearTimeout(limit); res([c, text]); });
    });
    if (code !== 0) failed++;
    console.log(`${code === 0 ? 'ok    ' : 'ERRO  '}${out.trim()} (${Math.round((Date.now() - from) / 1000)} s)`);
  }
}
const total = JOBS.length;
await Promise.all(Array.from({ length: slots }, worker));
console.log(`\n${total - failed}/${total} cenários em ${Math.round((Date.now() - began) / 1000)} s`);
process.exit(failed || !total ? 1 : 0);
