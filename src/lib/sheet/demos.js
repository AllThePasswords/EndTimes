// Public-domain tunes for trying the converter without a file.
//
// Melody tokens: <letter>[#|b]<octave>[:<quarters>] — "r" is a rest, "|" is ignored.
// Chord tokens:  <root>[quality][:<quarters>] — "N" means no chord. Default length is one bar.

import { finalizeScore, measureLength } from './score.js';
import { detectKey } from './theory.js';

const DEMOS = [
  {
    id: 'twinkle',
    title: 'Twinkle, Twinkle, Little Star',
    credit: 'Traditional',
    bpm: 96,
    timeSig: [4, 4],
    pickup: 0,
    melody: `
      C4 C4 G4 G4 | A4 A4 G4:2 | F4 F4 E4 E4 | D4 D4 C4:2 |
      G4 G4 F4 F4 | E4 E4 D4:2 | G4 G4 F4 F4 | E4 E4 D4:2 |
      C4 C4 G4 G4 | A4 A4 G4:2 | F4 F4 E4 E4 | D4 D4 C4:2`,
    chords: `
      C | F:2 C:2 | F:2 C:2 | G:2 C:2 |
      C:2 F:2 | C:2 G:2 | C:2 F:2 | C:2 G:2 |
      C | F:2 C:2 | F:2 C:2 | G:2 C:2`,
  },
  {
    id: 'ode-to-joy',
    title: 'Ode to Joy',
    credit: 'Ludwig van Beethoven',
    bpm: 108,
    timeSig: [4, 4],
    pickup: 0,
    melody: `
      E4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | E4:1.5 D4:0.5 D4:2 |
      E4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | D4:1.5 C4:0.5 C4:2 |
      D4 D4 E4 C4 | D4 E4:0.5 F4:0.5 E4 C4 | D4 E4:0.5 F4:0.5 E4 D4 | C4 D4 G3:2 |
      E4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | D4:1.5 C4:0.5 C4:2`,
    chords: `
      C | G | C | C:2 G:2 |
      C | G | C | G:2 C:2 |
      G:2 C:2 | G:2 C:2 | G | C:2 G:2 |
      C | G | C | G:2 C:2`,
  },
  {
    id: 'amazing-grace',
    title: 'Amazing Grace',
    credit: 'Traditional (New Britain)',
    bpm: 84,
    timeSig: [3, 4],
    pickup: 1,
    melody: `
      D4 |
      G4:2 B4:0.5 G4:0.5 | B4:2 A4 | G4:2 E4 | D4:2 D4 |
      G4:2 B4:0.5 G4:0.5 | B4:2 A4 | D5:5 B4 |
      D5:2 B4:0.5 G4:0.5 | B4:2 A4 | G4:2 E4 | D4:2 D4 |
      G4:2 B4:0.5 G4:0.5 | B4:2 A4 | G4:5`,
    chords: `
      N:1 |
      G | G7 | C | G |
      G | Em | D | D7 |
      G | G7 | C | G |
      Em | G:2 D:1 | G | G:2`,
  },
];

const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const QUALITY_SUFFIX = [
  ['maj7', 'maj7'], ['m7b5', 'm7b5'], ['dim7', 'dim7'], ['sus2', 'sus2'], ['sus4', 'sus4'],
  ['dim', 'dim'], ['aug', 'aug'], ['m7', 'min7'], ['m6', 'min6'], ['m', 'min'], ['7', 'dom7'], ['6', 'maj6'], ['', 'maj'],
];

function tokens(str) {
  return str.split(/\s+/).filter(t => t && t !== '|');
}

function parseMelody(str) {
  const notes = [];
  let t = 0;
  for (const tok of tokens(str)) {
    const [name, len] = tok.split(':');
    const dur = len ? Number(len) : 1;
    if (name !== 'r') {
      const m = name.match(/^([A-G])([#b]?)(-?\d)$/);
      if (!m) throw new Error(`Bad note token: ${tok}`);
      const alter = m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0;
      notes.push({ start: t, dur, midi: (Number(m[3]) + 1) * 12 + PC[m[1]] + alter });
    }
    t += dur;
  }
  return notes;
}

function parseChords(str, barLen) {
  const chords = [];
  let t = 0;
  for (const tok of tokens(str)) {
    const [name, len] = tok.split(':');
    const dur = len ? Number(len) : barLen;
    if (name !== 'N') {
      const m = name.match(/^([A-G])([#b]?)(.*)$/);
      const alter = m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0;
      const quality = QUALITY_SUFFIX.find(([suffix]) => suffix === m[3])?.[1];
      if (!quality) throw new Error(`Bad chord token: ${tok}`);
      chords.push({ start: t, dur, root: (PC[m[1]] + alter + 12) % 12, quality });
    }
    t += dur;
  }
  return chords;
}

export const demoList = DEMOS.map(({ id, title, credit }) => ({ id, title, credit }));

export function loadDemo(id) {
  const demo = DEMOS.find(d => d.id === id);
  const melody = parseMelody(demo.melody);
  const chords = parseChords(demo.chords, measureLength(demo.timeSig));
  return finalizeScore({
    title: demo.title,
    credit: demo.credit,
    bpm: demo.bpm,
    timeSig: demo.timeSig,
    pickup: demo.pickup,
    key: detectKey(melody, chords),
    melody,
    chords: [],
  }, { fileChords: chords });
}
