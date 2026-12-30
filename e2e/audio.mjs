import * as L from './lib.mjs';

/** Measures every song and effect: it is audible, does not clip, and the bars add up. Needs Vite. */
const part = process.argv[2] ?? 'songs';
await L.scenario(`Audio ${part}`, async () => {
  const tv = await L.openTV({ url: `${L.DEV}/`, init: () => {
    const connect = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function (d, ...rest) {
      if (d instanceof AudioDestinationNode && !(d.context instanceof OfflineAudioContext)) { if (!window.__ear) { window.__ear = d.context.createAnalyser(); window.__ear.fftSize = 32768; } connect.call(this, window.__ear); }
      return connect.call(this, d, ...rest);
    };
    window.__peak = async (ms) => { const buf = new Float32Array(32768); let peak = 0; for (const end = performance.now() + ms; performance.now() < end;) { await new Promise((r) => setTimeout(r, 120)); window.__ear?.getFloatTimeDomainData(buf); for (const v of buf) peak = Math.max(peak, Math.abs(v)); } return peak; };
  } });
  await tv.getByRole('button', { name: 'Jogar' }).click();
  const r = await tv.evaluate(async (part) => {
    const load = (re) => import(performance.getEntriesByType('resource').map((x) => x.name).find((x) => re.test(x)));
    const S = await load(/audio\/sound\.ts/), { SONGS } = await load(/audio\/songs\.ts/);
    // The explosion is made of random noise: draws it many times, without waiting for the speakers
    const many = async (name, times) => {
      const url = performance.getEntriesByType('resource').map((x) => x.name).find((x) => /audio\/sound\.ts/.test(x)), Real = window.AudioContext; let peak = 0;
      for (let i = 0; i < times; i++) {
        let off, go; window.AudioContext = function () { off = new OfflineAudioContext(1, 48000 * 3, 48000); go = off.resume.bind(off); off.resume = async () => {}; return off; };
        const fresh = await import(`${url}${url.includes('?') ? '&' : '?'}draw=${i}`); fresh.unlockAudio(); void off.suspend(1).then(() => { fresh.sfx[name](); return go(); });
        for (const v of (await off.startRendering()).getChannelData(0)) peak = Math.max(peak, Math.abs(v));
      }
      window.AudioContext = Real; return peak;
    };
    const out = { songs: {}, air: {}, sfx: {}, bars: {} };
    const len = (t) => t.split('|').flatMap((b) => { const n = b.trim().split(/\s+/).filter(Boolean); return [n.length]; });
    for (const [n, s] of Object.entries(SONGS)) out.bars[n] = [...s.tracks.map((t) => t.notes), s.drums].flatMap(len);
    if (part === 'effects') { for (const k of Object.keys(S.sfx)) { S.sfx[k](2); out.sfx[k] = await __peak(420); await new Promise((x) => setTimeout(x, 350)); } out.boom = await many('boom', 200); return out; }
    for (const n of Object.keys(SONGS)) { S.playSong(n); out.songs[n] = await __peak(2600); }
    S.playSong(null); await new Promise((x) => setTimeout(x, 900));
    for (const n of ['night', 'dusk', 'day']) { S.playAir(n); out.air[n] = await __peak(5000); }
    S.playSong('night', 0.9); S.playAir('night'); out.air['night with music'] = await __peak(4000);
    S.playSong(null); S.playAir(null); await new Promise((x) => setTimeout(x, 3000)); out.quiet = await __peak(600);
    return out;
  }, part);
  for (const [n, bars] of Object.entries(r.bars)) L.ok(bars.every((b) => b === 16), `${n}: bar without 16 steps (${bars})`);
  for (const [n, p] of [...Object.entries(r.songs), ...Object.entries(r.air), ...Object.entries(r.sfx)]) L.ok(p > 0.01 && p <= 1, `${n}: peak ${p.toFixed(3)}`);
  if (part === 'effects') L.ok(r.boom > 0.3 && r.boom <= 1, `the loudest of 200 explosions: ${r.boom.toFixed(3)}`);
  if (part === 'songs') L.ok(r.quiet < 0.01, `still audible after stopping: ${r.quiet}`);
  if (part === 'effects') console.log(`the loudest of 200 explosions: ${r.boom.toFixed(2)}`);
  console.log(Object.entries({ ...r.songs, ...r.air }).map(([n, p]) => `${n} ${p.toFixed(2)}`).join(' | '));
});
