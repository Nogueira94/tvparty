// Tiny tracker format: 16 steps per bar, bars separated by '|'.
// Notes are "C4", "F#3"; "." is a rest. Drums: k kick, s snare, h hat, o open hat.

export interface Track {
  wave: OscillatorType;
  gain: number;
  length: number; // in steps
  notes: string;
}

export interface Song {
  bpm: number;
  swing: number; // 0..0.5, delays every other step
  tracks: Track[];
  drums: string;
}

export type SongName = 'lobby' | 'quiz' | 'puzzle' | 'mystery' | 'show' | 'night' | 'day' | 'sprint' | 'baiao' | 'fuse' | 'scribble';

export const SONGS: Record<SongName, Song> = {
  // Friendly bar shuffle, C – Am – Dm – G
  lobby: {
    bpm: 104, swing: 0.28,
    tracks: [
      { wave: 'triangle', gain: 0.34, length: 2.6, notes:
        'C2 . . C3 . . G2 . C2 . . E2 . . G2 . | A1 . . A2 . . E2 . A1 . . C2 . . E2 . | D2 . . D3 . . A2 . D2 . . F2 . . A2 . | G1 . . G2 . . D2 . G1 . A1 . B1 . . .' },
      { wave: 'square', gain: 0.055, length: 1.2, notes:
        '. . . . E4 . . . . . . . E4 . . . | . . . . C4 . . . . . . . C4 . . . | . . . . F4 . . . . . . . F4 . . . | . . . . D4 . . . . . . . F4 . . .' },
      { wave: 'square', gain: 0.055, length: 1.2, notes:
        '. . . . G4 . . . . . . . G4 . . . | . . . . E4 . . . . . . . E4 . . . | . . . . A4 . . . . . . . A4 . . . | . . . . B4 . . . . . . . B4 . . .' },
      { wave: 'square', gain: 0.075, length: 1.8, notes:
        'G5 . . E5 . . G5 . A5 . G5 . E5 . . . | C5 . . D5 . . E5 . . . C5 . A4 . . . | D5 . . F5 . . A5 . G5 . F5 . D5 . . . | B4 . . D5 . . G5 . . . . . . . . . | ' +
        '. . . . . . E5 . G5 . A5 . C6 . . . | A5 . . G5 . . E5 . . . . . C5 . . . | F5 . . E5 . . D5 . F5 . A5 . F5 . . . | G5 . . F5 . . D5 . B4 . . . . . . .' },
    ],
    drums: 'k . h . s . h . k . h k s . h . | k . h . s . h . k . h . s . h o',
  },

  // Clock-driven, Am – F – C – G
  quiz: {
    bpm: 132, swing: 0,
    tracks: [
      { wave: 'sawtooth', gain: 0.13, length: 0.8, notes:
        'A1 . A1 A2 . A1 . A1 A1 . A1 A2 . A1 G1 . | F1 . F1 F2 . F1 . F1 F1 . F1 F2 . F1 E1 . | C2 . C2 C3 . C2 . C2 C2 . C2 C3 . C2 B1 . | G1 . G1 G2 . G1 . G1 G1 . G1 G2 . G#1 G#1 .' },
      { wave: 'square', gain: 0.045, length: 0.9, notes:
        'A4 C5 E5 C5 A4 C5 E5 C5 A4 C5 E5 C5 A4 C5 E5 C5 | A4 C5 F5 C5 A4 C5 F5 C5 A4 C5 F5 C5 A4 C5 F5 C5 | G4 C5 E5 C5 G4 C5 E5 C5 G4 C5 E5 C5 G4 C5 E5 C5 | G4 B4 D5 B4 G4 B4 D5 B4 G4 B4 D5 B4 G#4 B4 E5 B4' },
    ],
    drums: 'k . h . k . h . k . h . k . h h | k . h . k . h . k . h . k s h s',
  },

  // Patient and curious, room to talk over it
  puzzle: {
    bpm: 92, swing: 0.2,
    tracks: [
      { wave: 'triangle', gain: 0.32, length: 3.2, notes:
        'D2 . . . . . A2 . D2 . . . . . . . | A#1 . . . . . F2 . A#1 . . . . . . . | G1 . . . . . D2 . G1 . . . . . . . | A1 . . . . . E2 . A1 . . . C#2 . . .' },
      { wave: 'square', gain: 0.05, length: 1.2, notes:
        'D5 . A4 . F5 . A4 . . . . . . . . . | D5 . A#4 . F5 . A#4 . . . . . . . . . | D5 . G4 . A#4 . D5 . . . . . . . . . | C#5 . A4 . E5 . G5 . . . . . . . . .' },
    ],
    drums: '. . h . . . h . k . h . . . h . | . . h . . . h . k . h . s . . .',
  },

  // Tiptoe walking bass
  mystery: {
    bpm: 100, swing: 0.32,
    tracks: [
      { wave: 'triangle', gain: 0.36, length: 2, notes:
        'E2 . . . G2 . . . A2 . . . A#2 . . . | B2 . . . A#2 . . . A2 . . . G2 . . . | E2 . . . G2 . . . A2 . . . C3 . . . | B2 . . . F#2 . . . B1 . . . D#2 . . .' },
      { wave: 'square', gain: 0.045, length: 1.4, notes:
        '. . . . . . B4 . . . . . . . A#4 . | . . . . . . . . . . . . . . . . | . . . . . . G4 . B4 . E5 . . . . . | . . D#5 . . . . . . . . . . . . . | ' +
        '. . . . . . E5 . . . D5 . B4 . . . | . . . . . . . . . . . . . . . . | . . . . A4 . . . A#4 . B4 . . . . . | . . . . . . . . F#4 . . . . . . .' },
    ],
    drums: 'h . . . h . . h h . . . h . . h | h . . . h . . h h . . . s . . h',
  },

  // Game-show swagger, F – Dm – Bb – C
  show: {
    bpm: 116, swing: 0.22,
    tracks: [
      { wave: 'triangle', gain: 0.34, length: 1.6, notes:
        'F2 . . F2 . . A2 . C3 . . C3 A2 . G2 . | D2 . . D2 . . F2 . A2 . . A2 F2 . E2 . | A#1 . . A#1 . . D2 . F2 . . F2 D2 . C2 . | C2 . . C2 . . E2 . G2 . . G2 A2 . B2 .' },
      { wave: 'square', gain: 0.05, length: 0.9, notes:
        '. . A4 . . . A4 . . . A4 A4 . . . . | . . A4 . . . A4 . . . A4 A4 . . . . | . . F4 . . . F4 . . . F4 F4 . . . . | . . G4 . . . G4 . . . G4 G4 . A4 . .' },
      { wave: 'square', gain: 0.05, length: 0.9, notes:
        '. . C5 . . . C5 . . . C5 C5 . . . . | . . D5 . . . D5 . . . D5 D5 . . . . | . . A#4 . . . A#4 . . . A#4 A#4 . . . . | . . C5 . . . C5 . . . C5 C5 . C#5 . .' },
    ],
    drums: 'k . h . s . h . k . h k s . h . | k . h . s . h . k . h k s . s h',
  },

  // Everything at once, Em – G – A – B, for games of seconds
  sprint: {
    bpm: 152, swing: 0,
    tracks: [
      { wave: 'sawtooth', gain: 0.12, length: 0.7, notes:
        'E2 . E2 E2 . E2 E3 . E2 . E2 E2 . E2 D2 . | G2 . G2 G2 . G2 G3 . G2 . G2 G2 . G2 F#2 . | A2 . A2 A2 . A2 A3 . A2 . A2 A2 . A2 G2 . | B1 . B1 B1 . B1 B2 . B1 . B1 D#2 . F#2 A2 .' },
      { wave: 'square', gain: 0.05, length: 0.8, notes:
        'E5 . . B4 . . E5 . G5 . F#5 . E5 . B4 . | D5 . . B4 . . D5 . G5 . . . F#5 . D5 . | C#5 . . A4 . . C#5 . E5 . C#5 . A5 . E5 . | D#5 . F#5 . A5 . F#5 . B5 . . . . . . .' },
    ],
    drums: 'k . h k s . h . k h h k s . h h | k . h k s . h . k . k . s s h s',
  },

  // A baião for a crowded bar, G mixolydian: zabumba, triangle and a squeezebox
  baiao: {
    bpm: 124, swing: 0.1,
    tracks: [
      { wave: 'triangle', gain: 0.36, length: 1.7, notes:
        'G2 . . G2 . . D3 . G2 . . G2 . . B2 . | F2 . . F2 . . C3 . F2 . . F2 . . A2 . | C2 . . C2 . . G2 . C2 . . C2 . . E2 . | G2 . . G2 . . D3 . G2 . . D2 . . F2 .' },
      { wave: 'square', gain: 0.045, length: 0.8, notes:
        '. . B3 . . . B3 . . . B3 . B3 . . . | . . A3 . . . A3 . . . A3 . A3 . . . | . . G3 . . . G3 . . . G3 . G3 . . . | . . B3 . . . B3 . . . B3 . B3 . . .' },
      { wave: 'sawtooth', gain: 0.04, length: 1.1, notes:
        'G4 . B4 . D5 . . D5 E5 . D5 . B4 . . . | F5 . E5 . C5 . . C5 D5 . C5 . A4 . . . | E5 . . E5 D5 . C5 . E5 . G5 . E5 . . . | D5 . C5 . B4 . A4 . G4 . . . . . . .' },
    ],
    drums: 'k h h k h h s h k h h k h h s o | k h h k h h s h k h h k h h s s',
  },

  // A lit fuse, D minor: a ticking hat, a tiptoeing bass, and plenty of silence to talk over
  fuse: {
    bpm: 126, swing: 0,
    tracks: [
      { wave: 'triangle', gain: 0.34, length: 1.2, notes:
        'D2 . . D2 . . F2 . D2 . . . A2 . G#2 . | D2 . . D2 . . F2 . G2 . . . F2 . E2 . | A#1 . . A#1 . . D2 . A#1 . . . F2 . E2 . | A1 . . A1 . . C#2 . E2 . . . C#2 . A1 .' },
      { wave: 'square', gain: 0.035, length: 0.6, notes:
        '. . . . D5 . . . . . . . D5 . . . | . . . . D5 . . . . . . . F5 . E5 . | . . . . D5 . . . . . . . D5 . . . | . . . . C#5 . . . . . E5 . . . G5 .' },
    ],
    drums: 'k . h . h . h . k . h . h . h h | k . h . h . h . k . h . s . h h',
  },

  // Pencils on paper, C – Am – F – G: a bouncing bass, chords off the beat and a tune in a hurry
  scribble: {
    bpm: 138, swing: 0.12,
    tracks: [
      { wave: 'triangle', gain: 0.34, length: 1.3, notes:
        'C2 . . C3 . . G2 . C2 . . C3 . . B1 . | A1 . . A2 . . E2 . A1 . . A2 . . G1 . | F1 . . F2 . . C2 . F1 . . F2 . . F#1 . | G1 . . G2 . . D2 . G1 . . G2 . A1 B1 .' },
      { wave: 'square', gain: 0.045, length: 0.7, notes:
        '. . E4 . . . E4 . . . E4 . . . E4 . | . . E4 . . . E4 . . . E4 . . . E4 . | . . F4 . . . F4 . . . F4 . . . F4 . | . . F4 . . . F4 . . . F4 . . . F4 .' },
      { wave: 'square', gain: 0.045, length: 0.7, notes:
        '. . G4 . . . G4 . . . G4 . . . G4 . | . . C5 . . . C5 . . . C5 . . . C5 . | . . C5 . . . C5 . . . C5 . . . C5 . | . . B4 . . . B4 . . . B4 . . . B4 .' },
      { wave: 'square', gain: 0.06, length: 0.9, notes:
        'G5 G5 . E5 . C5 . . G5 G5 . A5 . . . . | E5 E5 . C5 . A4 . . E5 E5 . G5 . . . . | A5 A5 . F5 . C5 . . A5 A5 . C6 . A5 . . | B5 . A5 . G5 . F5 . D5 . . . . . . . | ' +
        '. . . . . . . . E5 . G5 . C6 . . . | . . . . . . . . C5 . E5 . A5 . . . | . . . . . . . . F5 . A5 . C6 . . . | D6 . B5 . G5 . . . B5 . . . . . . .' },
    ],
    drums: 'k . h . s . h . k k h . s . h h | k . h . s . h . k k h . s h s .',
  },

  // The village asleep: long low notes, an owl now and then. Leaves room for the narrator
  night: {
    bpm: 72, swing: 0,
    tracks: [
      { wave: 'triangle', gain: 0.3, length: 12, notes:
        'A1 . . . . . . . . . . . . . . . | F1 . . . . . . . . . . . . . . . | D2 . . . . . . . . . . . . . . . | E1 . . . . . . . . . . . . . . .' },
      { wave: 'sine', gain: 0.09, length: 3, notes:
        '. . . . E5 . . . . . D#5 . . . . . | . . . . . . . . . . . . C5 . . . | . . . . F5 . . . . . E5 . . . . . | . . . . . . . . B4 . . . G#4 . . .' },
      { wave: 'sine', gain: 0.07, length: 1.6, notes:
        '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | A4 . A4 A4 . . . . . . . . . . . .' },
    ],
    drums: '. . . . . . . . . . . . . . . . | . . . . h . . . . . . . h . . .',
  },

  // Morning in the village, G – Em – C – D, light enough to argue over
  day: {
    bpm: 96, swing: 0.22,
    tracks: [
      { wave: 'triangle', gain: 0.24, length: 3, notes:
        'G2 . . . D3 . . . G2 . . . B2 . . . | E2 . . . B2 . . . E2 . . . G2 . . . | C2 . . . G2 . . . C2 . . . E2 . . . | D2 . . . A2 . . . D2 . . . F#2 . . .' },
      { wave: 'triangle', gain: 0.1, length: 1.4, notes:
        '. . B3 . . . D4 . . . B3 . . . D4 . | . . B3 . . . E4 . . . B3 . . . E4 . | . . C4 . . . E4 . . . C4 . . . E4 . | . . A3 . . . D4 . . . A3 . . . F#4 .' },
      { wave: 'sine', gain: 0.1, length: 2.4, notes:
        'D5 . . . B4 . D5 . G5 . . . . . . . | . . . . E5 . D5 . B4 . . . . . . . | C5 . . . E5 . G5 . A5 . . . G5 . . . | F#5 . . . D5 . . . . . . . . . . . | ' +
        '. . . . G5 . A5 . B5 . . . G5 . . . | E5 . . . . . . . . . . . . . . . | E5 . D5 . C5 . . . . . . . . . . . | D5 . . . A4 . . . . . . . . . . .' },
    ],
    drums: '. . . . h . . . . . . . h . . . | . . . . h . . . . . . . h . h .',
  },
};
