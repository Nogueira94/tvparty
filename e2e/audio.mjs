import * as L from './lib.mjs';

/** Mede cada música e efeito: tem som, não estoura, e os compassos fecham. Precisa do Vite. */
const part = process.argv[2] ?? 'musicas';
await L.scenario(`Áudio ${part}`, async () => {
  const tv = await L.openTV({ url: `${L.DEV}/`, init: () => {
    const connect = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function (d, ...rest) {
      if (d instanceof AudioDestinationNode) { if (!window.__ear) { window.__ear = d.context.createAnalyser(); window.__ear.fftSize = 32768; } connect.call(this, window.__ear); }
      return connect.call(this, d, ...rest);
    };
    window.__peak = async (ms) => { const buf = new Float32Array(32768); let peak = 0; for (const end = performance.now() + ms; performance.now() < end;) { await new Promise((r) => setTimeout(r, 120)); window.__ear?.getFloatTimeDomainData(buf); for (const v of buf) peak = Math.max(peak, Math.abs(v)); } return peak; };
  } });
  await tv.getByRole('button', { name: 'Jogar' }).click();
  const r = await tv.evaluate(async (part) => {
    const load = (re) => import(performance.getEntriesByType('resource').map((x) => x.name).find((x) => re.test(x)));
    const S = await load(/audio\/sound\.ts/), { SONGS } = await load(/audio\/songs\.ts/);
    const out = { songs: {}, air: {}, sfx: {}, bars: {} };
    const len = (t) => t.split('|').flatMap((b) => { const n = b.trim().split(/\s+/).filter(Boolean); return [n.length]; });
    for (const [n, s] of Object.entries(SONGS)) out.bars[n] = [...s.tracks.map((t) => t.notes), s.drums].flatMap(len);
    if (part === 'efeitos') { for (const k of Object.keys(S.sfx)) { S.sfx[k](2); out.sfx[k] = await __peak(420); await new Promise((x) => setTimeout(x, 350)); } return out; }
    for (const n of Object.keys(SONGS)) { S.playSong(n); out.songs[n] = await __peak(2600); }
    S.playSong(null); await new Promise((x) => setTimeout(x, 900));
    for (const n of ['noite', 'tarde', 'dia']) { S.playAir(n); out.air[n] = await __peak(5000); }
    S.playSong('night', 0.9); S.playAir('noite'); out.air['noite com música'] = await __peak(4000);
    S.playSong(null); S.playAir(null); await new Promise((x) => setTimeout(x, 3000)); out.quiet = await __peak(600);
    return out;
  }, part);
  for (const [n, bars] of Object.entries(r.bars)) L.ok(bars.every((b) => b === 16), `${n}: compasso fora de 16 passos (${bars})`);
  for (const [n, p] of [...Object.entries(r.songs), ...Object.entries(r.air), ...Object.entries(r.sfx)]) L.ok(p > 0.01 && p <= 1, `${n}: pico ${p.toFixed(3)}`);
  if (part === 'musicas') L.ok(r.quiet < 0.01, `sobrou som depois de parar: ${r.quiet}`);
  console.log(Object.entries({ ...r.songs, ...r.air }).map(([n, p]) => `${n} ${p.toFixed(2)}`).join(' | '));
});
