// Music theory helpers: pitch spelling, keys, chords, key detection.
// Times throughout the sheet-music code are in quarter notes ("q").

export const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const LETTER_PC = [0, 2, 4, 5, 7, 9, 11];
const BLACK_PCS = new Set([1, 3, 6, 8, 10]);

export function mod(n, m) {
  return ((n % m) + m) % m;
}

export function isBlackKey(midi) {
  return BLACK_PCS.has(mod(midi, 12));
}

export function midiToFreq(midi) {
  return 440 * 2 ** ((midi - 69) / 12);
}

export function freqToMidi(freq) {
  return Math.round(69 + 12 * Math.log2(freq / 440));
}

// ---- Keys ----

// Major tonic pitch class for a key signature (number of sharps, negative = flats)
export function majorTonicPc(fifths) {
  return mod(fifths * 7, 12);
}

function tonicLetterIndex(fifths) {
  return mod(fifths * 4, 7);
}

// Preferred key signature for each major tonic pitch class (fewest accidentals)
const FIFTHS_FOR_MAJOR_PC = [0, -5, 2, -3, 4, -1, 6, 1, -4, 3, -2, 5];

export function fifthsForTonic(pc, mode = 'major') {
  const majorPc = mode === 'minor' ? mod(pc + 3, 12) : mod(pc, 12);
  return FIFTHS_FOR_MAJOR_PC[majorPc];
}

export function tonicPc(key) {
  const major = majorTonicPc(key.fifths);
  return key.mode === 'minor' ? mod(major + 9, 12) : major;
}

export function transposeKey(key, semitones) {
  return { fifths: fifthsForTonic(mod(tonicPc(key) + semitones, 12), key.mode), mode: key.mode };
}

// Diatonic scale degree index for each semitone above the major tonic,
// and how chromatic notes are spelled (#1, b3, #4, #5, b7).
const DIATONIC = { 0: 0, 2: 1, 4: 2, 5: 3, 7: 4, 9: 5, 11: 6 };
const CHROMATIC_DEGREE = { 1: 0, 3: 2, 6: 3, 8: 4, 10: 6 };

export function spellPc(pc, fifths) {
  const rel = mod(pc - majorTonicPc(fifths), 12);
  const degree = rel in DIATONIC ? DIATONIC[rel] : CHROMATIC_DEGREE[rel];
  const letter = mod(tonicLetterIndex(fifths) + degree, 7);
  const alter = mod(pc - LETTER_PC[letter] + 6, 12) - 6;
  return { letter, alter };
}

export function spellMidi(midi, fifths) {
  const { letter, alter } = spellPc(mod(midi, 12), fifths);
  const octave = Math.floor((midi - alter - LETTER_PC[letter]) / 12) - 1;
  return { letter, alter, octave };
}

const ACCIDENTAL_TEXT = { '-2': 'bb', '-1': 'b', 0: '', 1: '#', 2: '##' };
const ACCIDENTAL_UNICODE = { '-2': '𝄫', '-1': '♭', 0: '', 1: '♯', 2: '𝄪' };

export function formatSpelling({ letter, alter }, unicode = true) {
  return LETTERS[letter] + (unicode ? ACCIDENTAL_UNICODE : ACCIDENTAL_TEXT)[alter];
}

export function pcName(pc, fifths, unicode = true) {
  return formatSpelling(spellPc(pc, fifths), unicode);
}

export function noteName(midi, fifths, { octave = true, unicode = true } = {}) {
  const s = spellMidi(midi, fifths);
  return formatSpelling(s, unicode) + (octave ? s.octave : '');
}

// Alteration the key signature applies to each letter (C..B)
export function keySignatureAlters(fifths) {
  const alters = [0, 0, 0, 0, 0, 0, 0];
  const SHARP_ORDER = [3, 0, 4, 1, 5, 2, 6]; // F C G D A E B
  const FLAT_ORDER = [6, 2, 5, 1, 4, 0, 3]; // B E A D G C F
  for (let i = 0; i < Math.abs(fifths); i++) {
    if (fifths > 0) alters[SHARP_ORDER[i]] = 1;
    else alters[FLAT_ORDER[i]] = -1;
  }
  return alters;
}

export function keyName(key, unicode = true) {
  return `${pcName(tonicPc(key), key.fifths, unicode)} ${key.mode}`;
}

export function keySignatureText(fifths) {
  if (fifths === 0) return 'no sharps or flats';
  const n = Math.abs(fifths);
  const type = fifths > 0 ? 'sharp' : 'flat';
  const alters = keySignatureAlters(fifths);
  const names = LETTERS
    .map((l, i) => (alters[i] ? `${l}${fifths > 0 ? '♯' : '♭'}` : null))
    .filter(Boolean);
  return `${n} ${type}${n > 1 ? 's' : ''} (${names.join(', ')})`;
}

// ---- Chords ----

export const CHORD_QUALITIES = {
  maj: { intervals: [0, 4, 7], symbol: '', name: 'major' },
  min: { intervals: [0, 3, 7], symbol: 'm', name: 'minor' },
  dom7: { intervals: [0, 4, 7, 10], symbol: '7', name: 'dominant 7th' },
  min7: { intervals: [0, 3, 7, 10], symbol: 'm7', name: 'minor 7th' },
  maj7: { intervals: [0, 4, 7, 11], symbol: 'maj7', name: 'major 7th' },
  dim: { intervals: [0, 3, 6], symbol: 'dim', name: 'diminished' },
  dim7: { intervals: [0, 3, 6, 9], symbol: 'dim7', name: 'diminished 7th' },
  m7b5: { intervals: [0, 3, 6, 10], symbol: 'm7b5', name: 'half-diminished' },
  aug: { intervals: [0, 4, 8], symbol: 'aug', name: 'augmented' },
  sus2: { intervals: [0, 2, 7], symbol: 'sus2', name: 'suspended 2nd' },
  sus4: { intervals: [0, 5, 7], symbol: 'sus4', name: 'suspended 4th' },
  maj6: { intervals: [0, 4, 7, 9], symbol: '6', name: 'major 6th' },
  min6: { intervals: [0, 3, 7, 9], symbol: 'm6', name: 'minor 6th' },
};

// Letter steps above the root for each chord interval (3rd = 2 letters, etc.)
const INTERVAL_LETTER_STEPS = { 0: 0, 2: 1, 3: 2, 4: 2, 5: 3, 6: 4, 7: 4, 8: 4, 9: 5, 10: 6, 11: 6 };

export function chordPcs(chord) {
  return CHORD_QUALITIES[chord.quality].intervals.map(i => mod(chord.root + i, 12));
}

export function chordSymbol(chord, fifths, unicode = false) {
  const root = pcName(chord.root, fifths, unicode);
  return root + CHORD_QUALITIES[chord.quality].symbol;
}

export function chordKey(chord) {
  return `${chord.root}:${chord.quality}`;
}

// Spell each chord tone relative to the root letter (so E major is E–G♯–B, not E–A♭–B)
export function spellChordTones(chord, fifths) {
  const root = spellPc(chord.root, fifths);
  return CHORD_QUALITIES[chord.quality].intervals.map(interval => {
    const letter = mod(root.letter + INTERVAL_LETTER_STEPS[interval], 7);
    const pc = mod(chord.root + interval, 12);
    const alter = mod(pc - LETTER_PC[letter] + 6, 12) - 6;
    return { letter, alter, pc };
  });
}

export function sameChord(a, b) {
  if (!a || !b) return a === b;
  return a.root === b.root && a.quality === b.quality;
}

// ---- Key detection (Krumhansl–Kessler profiles) ----

const MAJOR_PROFILE = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
const MINOR_PROFILE = [6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];

function correlate(hist, profile, tonic) {
  const n = 12;
  const meanH = hist.reduce((a, b) => a + b, 0) / n;
  const meanP = profile.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let dh = 0;
  let dp = 0;
  for (let i = 0; i < n; i++) {
    const h = hist[mod(i + tonic, 12)] - meanH;
    const p = profile[i] - meanP;
    num += h * p;
    dh += h * h;
    dp += p * p;
  }
  return dh && dp ? num / Math.sqrt(dh * dp) : 0;
}

// notes: [{ midi, dur }], chords: [{ root, quality, dur }]
export function detectKey(notes, chords = []) {
  const hist = new Array(12).fill(0);
  for (const n of notes) hist[mod(n.midi, 12)] += n.dur;
  for (const c of chords) {
    for (const pc of chordPcs(c)) hist[pc] += c.dur * 0.5;
  }
  // Songs usually end on the tonic — give the final note and chord extra weight
  const last = notes[notes.length - 1];
  if (last) hist[mod(last.midi, 12)] += Math.max(1, last.dur) * 1.5;
  const lastChord = chords[chords.length - 1];
  if (lastChord) hist[lastChord.root] += 2;

  if (hist.every(v => v === 0)) return { fifths: 0, mode: 'major' };

  let best = { score: -Infinity, fifths: 0, mode: 'major' };
  for (let tonic = 0; tonic < 12; tonic++) {
    for (const [mode, profile] of [['major', MAJOR_PROFILE], ['minor', MINOR_PROFILE]]) {
      const score = correlate(hist, profile, tonic);
      if (score > best.score) best = { score, fifths: fifthsForTonic(tonic, mode), mode };
    }
  }
  return { fifths: best.fifths, mode: best.mode };
}

// Diatonic chords for a key, with a rough "how common is it" weight
export function diatonicChords(key) {
  const t = tonicPc(key);
  const at = (semis, quality, weight, role) => ({ root: mod(t + semis, 12), quality, weight, role });
  if (key.mode === 'minor') {
    return [
      at(0, 'min', 0.45, 'i'),
      at(5, 'min', 0.3, 'iv'),
      at(7, 'maj', 0.3, 'V'),
      at(7, 'dom7', 0.12, 'V7'),
      at(8, 'maj', 0.2, 'VI'),
      at(3, 'maj', 0.15, 'III'),
      at(10, 'maj', 0.15, 'VII'),
      at(7, 'min', 0.0, 'v'),
    ];
  }
  return [
    at(0, 'maj', 0.45, 'I'),
    at(5, 'maj', 0.3, 'IV'),
    at(7, 'maj', 0.3, 'V'),
    at(7, 'dom7', 0.12, 'V7'),
    at(9, 'min', 0.18, 'vi'),
    at(2, 'min', 0.12, 'ii'),
    at(4, 'min', 0.02, 'iii'),
  ];
}
