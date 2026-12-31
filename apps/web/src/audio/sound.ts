import { create } from 'zustand';
import { SONGS } from './songs.ts';
import type { Song, SongName } from './songs.ts';

/*
 * All audio is synthesised here: no files to load or license, and it works offline.
 * Browsers only allow sound after a tap or key press, so everything is a no-op until unlock().
 */

interface SoundSettings { music: boolean; sfx: boolean }

function load(): SoundSettings {
  try {
    const saved = JSON.parse(localStorage.getItem('tvpg:sound') ?? '{}') as Partial<SoundSettings>;
    return { music: saved.music ?? true, sfx: saved.sfx ?? true };
  } catch {
    return { music: true, sfx: true };
  }
}

export const useSound = create<SoundSettings & { toggle: (key: keyof SoundSettings) => void }>((set, get) => ({
  ...load(),
  toggle: (key) => {
    set({ [key]: !get()[key] });
    const { music, sfx } = get();
    try { localStorage.setItem('tvpg:sound', JSON.stringify({ music, sfx })); } catch { /* private mode */ }
    applyGains();
  },
}));

// ─── Graph ────────────────────────────────────────────────────────────────────

let ctx: AudioContext | null = null;
let musicBus: GainNode;
let sfxBus: GainNode;
let airBus: GainNode;
let noise: AudioBuffer;

const MUSIC_LEVEL = 0.5;
const SFX_LEVEL = 0.8;
const AIR_LEVEL = 0.7;
let level = 1;

function applyGains(): void {
  if (!ctx) return;
  const { music, sfx } = useSound.getState();
  musicBus.gain.setTargetAtTime(music ? MUSIC_LEVEL * level : 0, ctx.currentTime, 0.08);
  airBus.gain.setTargetAtTime(music ? AIR_LEVEL : 0, ctx.currentTime, 0.08);
  sfxBus.gain.setTargetAtTime(sfx ? SFX_LEVEL : 0, ctx.currentTime, 0.01);
}

export function unlockAudio(): void {
  if (!ctx) {
    if (typeof AudioContext === 'undefined') return;
    ctx = new AudioContext();
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -10;
    limiter.ratio.value = 8;
    limiter.connect(ctx.destination);
    musicBus = ctx.createGain();
    sfxBus = ctx.createGain();
    musicBus.gain.value = 0;
    sfxBus.gain.value = 0;
    musicBus.connect(limiter);
    sfxBus.connect(limiter);
    airBus = ctx.createGain();
    airBus.gain.value = 0;
    airBus.connect(limiter);

    noise = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    applyGains();
    if (wantedSong) startLoop(wantedSong);
    if (wantedAir) startAir(wantedAir);
  }
  if (ctx.state === 'suspended') void ctx.resume();
}

if (typeof document !== 'undefined') {
  for (const ev of ['pointerdown', 'keydown', 'touchend']) {
    document.addEventListener(ev, unlockAudio, { capture: true, passive: true });
  }
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    void (document.hidden ? ctx.suspend() : ctx.resume());
  });
}

// ─── Voices ───────────────────────────────────────────────────────────────────

const SEMIS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

export function noteToHz(note: string): number {
  const m = /^([A-G])(#?)(\d)$/.exec(note);
  if (!m) throw new Error(`Bad note "${note}"`);
  const midi = SEMIS[m[1]!]! + (m[2] ? 1 : 0) + (Number(m[3]) + 1) * 12;
  return 440 * 2 ** ((midi - 69) / 12);
}

interface ToneOpts { wave?: OscillatorType; gain?: number; dur?: number; at?: number; to?: number; bus?: GainNode }

function tone(hz: number, { wave = 'square', gain = 0.15, dur = 0.12, at = 0, to, bus }: ToneOpts = {}): void {
  if (!ctx) return;
  const t = Math.max(ctx.currentTime, bus ? at : ctx.currentTime + at);
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = wave;
  osc.frequency.setValueAtTime(hz, t);
  if (to) osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(gain, t + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(bus ?? sfxBus);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

interface HissOpts { gain?: number; dur?: number; at?: number; freq?: number; to?: number; type?: BiquadFilterType; bus?: GainNode }

function hiss({ gain = 0.2, dur = 0.1, at = 0, freq = 4000, to, type = 'highpass', bus }: HissOpts = {}): void {
  if (!ctx) return;
  const t = Math.max(ctx.currentTime, bus ? at : ctx.currentTime + at);
  const src = ctx.createBufferSource();
  const f = ctx.createBiquadFilter();
  const g = ctx.createGain();
  src.buffer = noise;
  src.loop = true;
  f.type = type;
  f.frequency.setValueAtTime(freq, t);
  if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(bus ?? sfxBus);
  src.start(t, Math.random() * 0.5);
  src.stop(t + dur + 0.02);
}

const run = (notes: string, step: number, o: ToneOpts = {}) =>
  notes.split(' ').forEach((n, i) => { if (n !== '.') tone(noteToHz(n), { ...o, at: (o.at ?? 0) + i * step }); });

/** Two glasses touching. */
function clink(pitch = 1, at = 0): void {
  tone(2100 * pitch, { wave: 'sine', gain: 0.16, dur: 0.35, at });
  tone(3370 * pitch, { wave: 'sine', gain: 0.1, dur: 0.28, at });
  tone(5230 * pitch, { wave: 'sine', gain: 0.05, dur: 0.18, at });
}

const JOIN_SCALE = ['C5', 'D5', 'E5', 'G5', 'A5', 'C6', 'D6', 'E6', 'G5', 'A5', 'C6', 'E6'];

// ─── Sound effects ────────────────────────────────────────────────────────────

export const sfx = {
  tap: () => tone(520, { gain: 0.09, dur: 0.05, to: 700 }),
  move: () => tone(380, { wave: 'triangle', gain: 0.14, dur: 0.05 }),
  back: () => tone(500, { gain: 0.09, dur: 0.09, to: 260 }),
  /** Opening the bar: ring-pull, then fizz. */
  open: () => {
    hiss({ gain: 0.35, dur: 0.05, freq: 2500 });
    tone(900, { gain: 0.12, dur: 0.05, to: 300 });
    hiss({ gain: 0.2, dur: 0.7, at: 0.05, freq: 7000, to: 3000 });
    run('C5 E5 G5 C6', 0.08, { at: 0.25, gain: 0.1, dur: 0.16 });
  },
  /** Everyone gets their own note, so the room learns who walked in. */
  join: (seat: number) => {
    const n = noteToHz(JOIN_SCALE[seat % JOIN_SCALE.length]!);
    clink(1 + (seat % 5) * 0.06);
    tone(n / 2, { gain: 0.1, dur: 0.1, at: 0.05 });
    tone(n, { gain: 0.1, dur: 0.2, at: 0.14 });
  },
  leave: () => run('E5 C5 G4', 0.09, { gain: 0.08, dur: 0.12 }),
  count: (left: number) => {
    tone(noteToHz('G4') * (left === 1 ? 1.12 : 1), { gain: 0.2, dur: 0.18 });
    tone(180, { wave: 'sine', gain: 0.4, dur: 0.2, to: 420 }); // glug
  },
  go: () => { run('C5 G5 C6', 0.05, { gain: 0.16, dur: 0.3 }); hiss({ gain: 0.22, dur: 0.5, freq: 5000, to: 2000 }); },
  tick: (urgent = false) => tone(urgent ? 1320 : 990, { gain: 0.11, dur: 0.045 }),
  timeUp: () => { tone(300, { wave: 'sawtooth', gain: 0.16, dur: 0.5, to: 90 }); hiss({ gain: 0.12, dur: 0.3, freq: 900, type: 'lowpass' }); },
  /** A player locked something in; pitch climbs as the table fills up. */
  lockIn: (n: number) => { clink(0.8 + n * 0.05); tone(300 + n * 45, { wave: 'triangle', gain: 0.18, dur: 0.09 }); },
  sent: () => run('E5 A5', 0.06, { gain: 0.12, dur: 0.12 }),
  correct: () => { run('C5 E5 G5 C6 E6', 0.07, { gain: 0.14, dur: 0.22 }); clink(1.1, 0.35); },
  wrong: () => { run('E4 D#4', 0.13, { wave: 'sawtooth', gain: 0.12, dur: 0.16 }); tone(140, { wave: 'triangle', gain: 0.3, dur: 0.35, at: 0.26, to: 70 }); },
  miss: () => tone(220, { wave: 'sawtooth', gain: 0.13, dur: 0.18, to: 120 }),
  reveal: () => { for (let i = 0; i < 9; i++) hiss({ gain: 0.05 + i * 0.012, dur: 0.05, at: i * 0.045, freq: 1800, type: 'bandpass' }); run('G5 C6', 0.09, { at: 0.43, gain: 0.14, dur: 0.3 }); },
  /** A coaster slapped on the counter. */
  clue: () => { hiss({ gain: 0.35, dur: 0.06, freq: 900, type: 'lowpass' }); run('B4 E5', 0.07, { at: 0.05, gain: 0.1, dur: 0.14 }); },
  turn: () => run('A5 A5 D6', 0.09, { gain: 0.14, dur: 0.12 }),
  suspense: () => { run('E3 F3 E3', 0.22, { wave: 'sawtooth', gain: 0.12, dur: 0.4 }); tone(82, { wave: 'triangle', gain: 0.35, dur: 1 }); },
  stamp: () => { tone(120, { wave: 'sine', gain: 0.6, dur: 0.18, to: 50 }); hiss({ gain: 0.4, dur: 0.07, freq: 1200, type: 'lowpass' }); },
  win: () => {
    run('G4 C5 E5 G5 . E5 G5', 0.12, { gain: 0.15, dur: 0.22 });
    run('C4 . C4 . . . C4', 0.12, { wave: 'triangle', gain: 0.3, dur: 0.25 });
    run('C6 E6 G6', 0.03, { at: 0.98, gain: 0.1, dur: 0.7 });
    for (let i = 0; i < 6; i++) clink(0.85 + Math.random() * 0.4, 1 + i * 0.11);
  },
  howl: () => {
    tone(290, { wave: 'triangle', gain: 0.3, dur: 0.5, to: 620 });
    tone(620, { wave: 'triangle', gain: 0.32, dur: 1.1, at: 0.42, to: 560 });
    tone(560, { wave: 'triangle', gain: 0.2, dur: 0.7, at: 1.45, to: 260 });
  },
  rooster: () => {
    run('G5 G5 C6', 0.13, { wave: 'sawtooth', gain: 0.1, dur: 0.12 });
    tone(1180, { wave: 'sawtooth', gain: 0.11, dur: 0.75, at: 0.42, to: 620 });
  },
  bell: () => { for (const at of [0, 0.7]) { tone(392, { wave: 'sine', gain: 0.3, dur: 1.2, at }); tone(1046, { wave: 'sine', gain: 0.12, dur: 0.7, at }); } },
  shot: () => { hiss({ gain: 0.7, dur: 0.35, freq: 1800, to: 200, type: 'lowpass' }); tone(170, { wave: 'sine', gain: 0.6, dur: 0.25, to: 40 }); hiss({ gain: 0.12, dur: 0.7, at: 0.3, freq: 700, type: 'lowpass' }); },
  spirits: () => run('E5 B5 A5 E6', 0.16, { wave: 'sine', gain: 0.14, dur: 0.7 }),
  /** One letter of the narrator's text. */
  type: () => tone(310 + Math.random() * 50, { wave: 'triangle', gain: 0.07, dur: 0.035 }),
  pour: () => { hiss({ gain: 0.12, dur: 0.5, freq: 1400, type: 'bandpass' }); tone(170, { wave: 'sine', gain: 0.3, dur: 0.6, to: 420 }); },
  /** A bottle cap. */
  pop: () => { tone(900, { wave: 'sine', gain: 0.35, dur: 0.07, to: 260 }); hiss({ gain: 0.25, dur: 0.22, at: 0.03, freq: 6000 }); },
  clink: () => clink(1.05),
  splat: () => { hiss({ gain: 0.45, dur: 0.12, freq: 700, type: 'lowpass' }); tone(210, { wave: 'triangle', gain: 0.25, dur: 0.12, to: 90 }); },
  /** The counter bell: somebody got their order. */
  ding: (n = 0) => { const hz = 1318 * (1 + (n % 4) * 0.06); tone(hz, { wave: 'sine', gain: 0.24, dur: 0.5 }); tone(hz * 2.4, { wave: 'sine', gain: 0.08, dur: 0.3 }); },
  /** A customer walks out and slams the door. */
  slam: () => { run('D4 B3', 0.09, { wave: 'sawtooth', gain: 0.1, dur: 0.1 }); hiss({ gain: 0.45, dur: 0.14, at: 0.2, freq: 500, type: 'lowpass' }); tone(95, { wave: 'sine', gain: 0.5, dur: 0.18, at: 0.2, to: 45 }); },
  /** A barrel goes up. The noise is different every time: any louder and it sometimes clips. */
  boom: () => { hiss({ gain: 0.55, dur: 0.9, freq: 1600, to: 90, type: 'lowpass' }); tone(120, { wave: 'sine', gain: 0.65, dur: 0.7, to: 28 }); tone(240, { wave: 'sawtooth', gain: 0.15, dur: 0.35, to: 40 }); hiss({ gain: 0.14, dur: 1.4, at: 0.5, freq: 600, type: 'lowpass' }); },
  /** The fuse catches. */
  fuse: () => { hiss({ gain: 0.3, dur: 0.1, freq: 5000 }); hiss({ gain: 0.14, dur: 1.3, at: 0.08, freq: 6500, to: 8500 }); },
  /** A lamp on the barrel: every colour has its own note. */
  lamp: (i: number) => tone([330, 415, 494, 622][i % 4]!, { wave: 'triangle', gain: 0.28, dur: 0.34 }),
  /** The letters go round, slower and slower. */
  reel: () => { for (let i = 0, at = 0, gap = 0.06; at < 3.3; i++, at += gap, gap *= 1.07) tone(i % 2 ? 660 : 550, { wave: 'triangle', gain: 0.16, dur: 0.045, at }); },
  /** STOP! Brakes, and a hand on the table. */
  stop: () => { tone(1500, { wave: 'sawtooth', gain: 0.07, dur: 0.34, to: 620 }); tone(1130, { wave: 'sawtooth', gain: 0.06, dur: 0.34, to: 480 }); tone(130, { wave: 'sine', gain: 0.6, dur: 0.24, at: 0.32, to: 45 }); hiss({ gain: 0.4, dur: 0.09, at: 0.32, freq: 1100, type: 'lowpass' }); },
  /** Caught: a trumpet that laughs at you. */
  troll: () => { run('A#4 A4 G#4', 0.2, { wave: 'sawtooth', gain: 0.13, dur: 0.18 }); for (let i = 0; i < 5; i++) tone(i % 2 ? 370 : 392, { wave: 'sawtooth', gain: 0.12, dur: 0.13, at: 0.6 + i * 0.11 }); },
  whistle: () => { tone(1900, { gain: 0.09, dur: 0.16, to: 2300 }); tone(2300, { gain: 0.09, dur: 0.4, at: 0.2, to: 1700 }); },
  powerDown: () => { tone(420, { wave: 'sawtooth', gain: 0.13, dur: 0.9, to: 45 }); hiss({ gain: 0.2, dur: 0.06, freq: 3000 }); },
  lose: () => run('G4 F#4 F4 E4', 0.2, { wave: 'sawtooth', gain: 0.1, dur: 0.3 }),
};

export function buzz(pattern: number | number[]): void {
  // Browsers refuse (and complain) until the page has been touched
  if (navigator.userActivation?.hasBeenActive === false) return;
  if (useSound.getState().sfx) try { navigator.vibrate?.(pattern); } catch { /* unsupported */ }
}

// ─── Music ────────────────────────────────────────────────────────────────────

const parse = (s: string) => s.split('|').flatMap((bar) => bar.trim().split(/\s+/)).filter(Boolean);
const LOOKAHEAD_S = 0.2;

let wantedSong: SongName | null = null;
let loop: ReturnType<typeof setInterval> | null = null;

function drum(ch: string, at: number): void {
  const bus = musicBus;
  if (ch === 'k') tone(150, { wave: 'sine', gain: 0.5, dur: 0.14, to: 45, at, bus });
  else if (ch === 's') hiss({ gain: 0.16, dur: 0.11, freq: 1500, at, bus });
  else if (ch === 'h') hiss({ gain: 0.055, dur: 0.035, freq: 8000, at, bus });
  else if (ch === 'o') hiss({ gain: 0.06, dur: 0.14, freq: 7000, at, bus });
}

function startLoop(name: SongName): void {
  if (loop) clearInterval(loop);
  if (!ctx) return;
  const song: Song = SONGS[name];
  const tracks = song.tracks.map((t) => ({ ...t, seq: parse(t.notes) }));
  const drums = parse(song.drums);
  const step = 60 / song.bpm / 4;
  let i = 0;
  let next = ctx.currentTime + 0.1;

  loop = setInterval(() => {
    if (!ctx || ctx.state !== 'running') return;
    if (next < ctx.currentTime - 0.5) next = ctx.currentTime + 0.05; // tab was asleep: don't play catch-up
    while (next < ctx.currentTime + LOOKAHEAD_S) {
      const at = next + (i % 2 ? step * song.swing : 0);
      for (const t of tracks) {
        const n = t.seq[i % t.seq.length]!;
        if (n !== '.') tone(noteToHz(n), { wave: t.wave, gain: t.gain, dur: t.length * step, at, bus: musicBus });
      }
      drum(drums[i % drums.length]!, at);
      i++;
      next += step;
    }
  }, 50);
}

export function playSong(name: SongName | null, volume = 1): void {
  level = volume;
  applyGains();
  if (name === wantedSong) return;
  wantedSong = name;
  if (loop) { clearInterval(loop); loop = null; }
  if (name) startLoop(name);
}

// ─── Ambience ─────────────────────────────────────────────────────────────────

/** What the village sounds like, under the music. */
export type Air = 'night' | 'dusk' | 'day';

let wantedAir: Air | null = null;
let stopAir: (() => void) | null = null;

const between = (a: number, b: number) => a + Math.random() * (b - a);

/** Wind that swells and dies: filtered noise with two slow waves on it. */
function wind(out: GainNode, freq: number, gain: number): AudioScheduledSourceNode[] {
  const c = ctx!;
  const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  src.buffer = noise;
  src.loop = true;
  f.type = 'bandpass';
  f.frequency.value = freq;
  f.Q.value = 1.4;
  g.gain.value = gain;
  src.connect(f).connect(g).connect(out);
  src.start();
  const sway = (hz: number, depth: number, target: AudioParam) => {
    const lfo = c.createOscillator(), d = c.createGain();
    lfo.frequency.value = hz;
    d.gain.value = depth;
    lfo.connect(d).connect(target);
    lfo.start();
    return lfo;
  };
  return [src, sway(0.07, freq * 0.45, f.frequency), sway(0.11, gain * 0.6, g.gain)];
}

/** Two low notes slightly apart: the slow beat between them is what makes the night tense. */
function drone(out: GainNode): AudioScheduledSourceNode[] {
  return [[55, 0.16], [55.7, 0.16], [82.8, 0.06], [110.5, 0.05]].map(([hz, gain]) => {
    const o = ctx!.createOscillator(), g = ctx!.createGain();
    o.type = 'triangle';
    o.frequency.value = hz!;
    g.gain.value = gain!;
    o.connect(g).connect(out);
    o.start();
    return o;
  });
}

type Critter = (bus: GainNode, t: number) => void;

const cricket: Critter = (bus, t) => {
  const hz = between(4100, 4700);
  for (let i = 0; i < 9; i++) tone(hz, { wave: 'sine', gain: 0.022, dur: 0.04, at: t + i * 0.062 + (i > 4 ? 0.2 : 0), bus });
};
const heartbeat: Critter = (bus, t) => {
  tone(62, { wave: 'sine', gain: 0.5, dur: 0.2, to: 38, at: t, bus });
  tone(56, { wave: 'sine', gain: 0.36, dur: 0.24, to: 34, at: t + 0.27, bus });
};
const owl: Critter = (bus, t) => {
  for (const [at, dur] of [[0, 0.2], [0.42, 0.16], [0.64, 0.5]] as const) tone(392, { wave: 'sine', gain: 0.1, dur, to: 345, at: t + at, bus });
};
const farHowl: Critter = (bus, t) => {
  tone(300, { wave: 'sine', gain: 0.07, dur: 0.7, to: 520, at: t, bus });
  tone(520, { wave: 'sine', gain: 0.08, dur: 1.6, to: 430, at: t + 0.55, bus });
};
const creak: Critter = (bus, t) => {
  for (let i = 0; i < 7; i++) tone(between(150, 210), { wave: 'sawtooth', gain: 0.03, dur: 0.05, at: t + i * between(0.07, 0.11), bus });
};
const bird: Critter = (bus, t) => {
  const hz = between(2300, 3500), n = 2 + Math.floor(Math.random() * 4);
  for (let i = 0; i < n; i++) tone(hz * between(0.94, 1.06), { wave: 'sine', gain: 0.06, dur: 0.09, to: hz * between(1.15, 1.4), at: t + i * 0.13, bus });
};
const cuckoo: Critter = (bus, t) => {
  tone(698, { wave: 'sine', gain: 0.06, dur: 0.22, at: t, bus });
  tone(554, { wave: 'sine', gain: 0.06, dur: 0.34, at: t + 0.3, bus });
};

/** Each sound with the shortest and longest pause, in seconds, between two of them. */
const AIR: Record<Air, { wind: [freq: number, gain: number]; drone?: true; life: [Critter, number, number][] }> = {
  night: { wind: [340, 0.5], drone: true, life: [[heartbeat, 1.5, 1.5], [cricket, 1.2, 3.5], [owl, 7, 15], [farHowl, 12, 24], [creak, 9, 20]] },
  dusk: { wind: [420, 0.3], life: [[cricket, 1, 2.6], [heartbeat, 2.2, 2.2], [owl, 10, 20]] },
  day: { wind: [900, 0.09], life: [[bird, 0.6, 2.4], [bird, 1.5, 4.5], [cuckoo, 7, 15]] },
};

function startAir(name: Air): void {
  if (!ctx) return;
  const c = ctx, bus = c.createGain();
  bus.gain.value = 0;
  bus.gain.setTargetAtTime(1, c.currentTime, 0.7);
  bus.connect(airBus);
  const sounding = [...wind(bus, ...AIR[name].wind), ...(AIR[name].drone ? drone(bus) : [])];
  const timers = new Set<ReturnType<typeof setTimeout>>();
  for (const [critter, min, max] of AIR[name].life) {
    const wait = (s: number) => {
      const id = setTimeout(() => {
        timers.delete(id);
        if (c.state === 'running') critter(bus, c.currentTime + 0.03);
        wait(between(min, max));
      }, s * 1000);
      timers.add(id);
    };
    wait(between(0.3, min));
  }
  stopAir = () => {
    for (const id of timers) clearTimeout(id);
    bus.gain.setTargetAtTime(0, c.currentTime, 0.5);
    for (const n of sounding) n.stop(c.currentTime + 3);
    setTimeout(() => bus.disconnect(), 3500);
  };
}

export function playAir(name: Air | null): void {
  if (name === wantedAir) return;
  wantedAir = name;
  stopAir?.();
  stopAir = null;
  if (name) startAir(name);
}

/** For tests and the console. */
export const audioState = () => ({ state: ctx?.state ?? 'locked', song: wantedSong, looping: loop !== null, air: wantedAir });
