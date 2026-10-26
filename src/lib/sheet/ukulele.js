// Soprano/concert/tenor ukulele in standard re-entrant tuning: G4 C4 E4 A4.

import { fitToRange } from './score.js';
import { CHORD_QUALITIES, chordKey, chordPcs, chordSymbol, mod } from './theory.js';

export const UKE_STRINGS = [
  { name: 'G', midi: 67 },
  { name: 'C', midi: 60 },
  { name: 'E', midi: 64 },
  { name: 'A', midi: 69 },
];
export const UKE_MELODY_RANGE = [60, 81]; // C4 up to the 12th fret of the A string
const MAX_FRET = 12;

// Standard shapes from common chord charts, by root pitch class (C = 0)
const STANDARD_SHAPES = {
  maj: ['0003', '1114', '2220', '0331', '4442', '2010', '3121', '0232', '5343', '2100', '3211', '4322'],
  min: ['0333', '1104', '2210', '3321', '0432', '1013', '2120', '0231', '4342', '2000', '3111', '4222'],
  dom7: ['0001', '1112', '2223', '3334', '1202', '2313', '3424', '0212', '1323', '0100', '1211', '2322'],
  min7: ['3333', '1102', '2213', '3324', '0202', '1313', '2424', '0211', null, '0000', '1111', '2222'],
  maj7: ['0002', '1113', '2224', '3335', '1302', '2410', null, '0222', '1333', '1100', '3210', null],
};

function shapePcs(frets) {
  return frets.map((f, i) => mod(UKE_STRINGS[i].midi + f, 12));
}

// Assign fingers (1 index … 4 pinky) to a shape, or return null if unplayable
export function fingerShape(frets) {
  const fretted = frets.map((f, s) => ({ s, f })).filter(x => x.f > 0);
  if (!fretted.length) return { fingers: [0, 0, 0, 0], barre: null };
  const min = Math.min(...fretted.map(x => x.f));
  const max = Math.max(...fretted.map(x => x.f));
  if (max - min > 3) return null;
  const fingers = [0, 0, 0, 0];
  let barre = null;

  const atMin = fretted.filter(x => x.f === min);
  const firstAtMin = atMin[0].s;
  const barrePossible = atMin.length >= 2 && frets.slice(firstAtMin).every(f => f >= min);
  let rest = fretted;
  let prevFinger = 0;
  if (barrePossible && (fretted.length > 3 || atMin.length >= 3 || frets.slice(firstAtMin).length === atMin.length)) {
    // One finger lays flat across the strings at the lowest fret
    barre = { fret: min, from: firstAtMin, to: 3 };
    for (const x of atMin) fingers[x.s] = 1;
    rest = fretted.filter(x => x.f !== min);
    prevFinger = 1;
  } else if (max <= 4 && new Set(fretted.map(x => x.f)).size === fretted.length) {
    // First position, one note per fret: use the finger that matches the fret
    for (const x of fretted) fingers[x.s] = x.f;
    return { fingers, barre: null };
  }

  const order = rest.slice().sort((a, b) => a.f - b.f || a.s - b.s);
  for (const x of order) {
    const finger = Math.max(prevFinger + 1, x.f - min + 1);
    if (finger > 4) return null;
    fingers[x.s] = finger;
    prevFinger = finger;
  }
  return { fingers, barre };
}

function shapeCost(frets, chord) {
  const fingering = fingerShape(frets);
  if (!fingering) return null;
  const fretted = frets.filter(f => f > 0);
  const maxFret = fretted.length ? Math.max(...fretted) : 0;
  const minFret = fretted.length ? Math.min(...fretted) : 0;
  const pcs = new Set(shapePcs(frets));
  const missingFifth = CHORD_QUALITIES[chord.quality].intervals.includes(7) && !pcs.has(mod(chord.root + 7, 12));
  const fingerCount = new Set(fingering.fingers.filter(Boolean)).size;
  return {
    cost: maxFret + (maxFret - minFret) * 0.6 + fingerCount * 0.6 + (fingering.barre ? 0.8 : 0) + (missingFifth ? 0.8 : 0),
    fingering,
  };
}

const shapeCache = new Map();

export function ukuleleChordShape(chord) {
  const id = chordKey(chord);
  if (shapeCache.has(id)) return shapeCache.get(id);

  let best = null;
  const standard = STANDARD_SHAPES[chord.quality]?.[chord.root];
  if (standard) {
    const frets = standard.split('').map(Number);
    const c = shapeCost(frets, chord);
    if (c) best = { frets, ...c };
  }

  if (!best) {
    const pcs = chordPcs(chord);
    const allowed = new Set(pcs);
    // Root, 3rd and any 7th/6th must be present; a perfect 5th may be left out
    const required = CHORD_QUALITIES[chord.quality].intervals
      .filter(i => i !== 7)
      .map(i => mod(chord.root + i, 12));
    for (let a = 0; a <= MAX_FRET; a++) {
      for (let b = 0; b <= MAX_FRET; b++) {
        for (let c = 0; c <= MAX_FRET; c++) {
          for (let d = 0; d <= MAX_FRET; d++) {
            const frets = [a, b, c, d];
            const got = shapePcs(frets);
            if (!got.every(pc => allowed.has(pc))) continue;
            if (!required.every(pc => got.includes(pc))) continue;
            const cost = shapeCost(frets, chord);
            if (cost && (!best || cost.cost < best.cost)) best = { frets, ...cost };
          }
        }
      }
    }
  }

  const result = best && {
    frets: best.frets,
    fingers: best.fingering.fingers,
    barre: best.fingering.barre,
    cost: best.cost,
  };
  shapeCache.set(id, result);
  return result;
}

// Choose a string and fret for each melody note, keeping the hand still where possible
function tabPositions(notes) {
  const options = notes.map(n => UKE_STRINGS
    .map((s, string) => ({ string, fret: n.midi - s.midi }))
    .filter(o => o.fret >= 0 && o.fret <= MAX_FRET + 3));

  const local = o => o.fret * 0.25 + (o.fret > MAX_FRET ? 3 : 0);
  const move = (a, b) => {
    if (a.fret === 0 || b.fret === 0) return Math.abs(a.string - b.string) * 0.05;
    const d = Math.abs(a.fret - b.fret);
    return (d > 3 ? d * 0.8 : d * 0.15) + Math.abs(a.string - b.string) * 0.05;
  };

  if (!notes.length) return [];
  let cost = options[0].map(local);
  const back = [];
  for (let i = 1; i < notes.length; i++) {
    const next = [];
    const ptr = [];
    for (const o of options[i]) {
      let best = Infinity;
      let arg = 0;
      options[i - 1].forEach((p, k) => {
        const c = cost[k] + move(p, o);
        if (c < best) { best = c; arg = k; }
      });
      next.push(best + local(o));
      ptr.push(arg);
    }
    back.push(ptr);
    cost = next;
  }
  let idx = cost.indexOf(Math.min(...cost));
  const path = [idx];
  for (let i = back.length - 1; i >= 0; i--) {
    idx = back[i][idx];
    path.unshift(idx);
  }
  return path.map((p, i) => options[i][p]);
}

const STRUMS = {
  '4/4': { easy: 'D – D – D – D –', next: 'D – D U – U D U', counts: '1 & 2 & 3 & 4 &' },
  '2/4': { easy: 'D – D –', next: 'D – D U', counts: '1 & 2 &' },
  '3/4': { easy: 'D – D – D –', next: 'D – D U D U', counts: '1 & 2 & 3 &' },
  '6/8': { easy: 'D – – D – –', next: 'D – U D – U', counts: '1 2 3 4 5 6' },
  '12/8': { easy: 'D – – D – – D – – D – –', next: 'D – U D – U D – U D – U', counts: '1 2 3 4 5 6 7 8 9 10 11 12' },
};

export function arrangeUkulele(score) {
  const fit = fitToRange(score.melody, UKE_MELODY_RANGE, m => (m - 60) * 0.05);
  const positions = tabPositions(fit.notes);
  const tab = fit.notes.map((n, i) => ({ ...n, ...positions[i] }));

  const chordsUsed = [];
  const seen = new Set();
  for (const c of score.chords) {
    const id = chordKey(c);
    if (seen.has(id)) continue;
    seen.add(id);
    chordsUsed.push({ ...c, symbol: chordSymbol(c, score.key.fifths, true), shape: ukuleleChordShape(c) });
  }

  const meter = `${score.timeSig[0]}/${score.timeSig[1]}`;
  const strum = STRUMS[meter] || STRUMS['4/4'];
  const hardChords = chordsUsed.filter(c => c.shape && (c.shape.barre || Math.max(...c.shape.frets) > 4));

  const tips = [
    'Hold the ukulele with the neck to your left (if right-handed). Strings from top to bottom are G, C, E, A.',
    'Press just behind the metal fret wire with your fingertips. Numbers on the chord boxes show which finger to use: 1 index, 2 middle, 3 ring, 4 pinky.',
    `Strum with your index finger. Start with: ${strum.easy}  (count ${strum.counts}). When that feels easy, try: ${strum.next}`,
    'Change chords where the chord name appears above the music. Practise each change slowly on its own first.',
  ];
  if (hardChords.length) {
    tips.push(`${hardChords.map(c => c.symbol).join(', ')} ${hardChords.length === 1 ? 'is' : 'are'} trickier. Try the transpose buttons to find a key with easier chords.`);
  }
  tips.push('Tab shows the melody: each line is a string (A on top), and the number is the fret to press. 0 means play the string open.');

  const chordCost = chordsUsed.reduce((s, c) => s + (c.shape ? c.shape.cost : 20), 0);
  return {
    instrument: 'ukulele',
    notes: fit.notes,
    tab,
    octaveShift: fit.octaveShift,
    folded: fit.folded,
    chordsUsed,
    strum,
    tips,
    difficulty: chordsUsed.length ? chordCost / chordsUsed.length : 0,
  };
}
