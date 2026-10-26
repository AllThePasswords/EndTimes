// The Score model shared by every importer and arranger.
//
// {
//   title, credit, bpm,
//   timeSig: [beats, beatUnit],
//   pickup,                       // length of an opening partial bar, in quarters
//   key: { fifths, mode },
//   melody: [{ start, dur, midi }],          // monophonic, sorted, in quarters
//   chords: [{ start, dur, root, quality }], // sorted, non-overlapping
//   chordSource: 'file' | 'detected' | 'auto' | 'none',
// }

import {
  chordPcs, detectKey, diatonicChords, mod, sameChord, transposeKey, CHORD_QUALITIES,
} from './theory.js';

export const GRID = 0.25; // sixteenth notes

export function measureLength(timeSig) {
  return timeSig[0] * (4 / timeSig[1]);
}

// Start times of each bar, covering [0, end)
export function barStarts(score, end) {
  const len = measureLength(score.timeSig);
  const starts = [0];
  let t = score.pickup > 0 ? score.pickup : len;
  while (t < end - 1e-6) {
    starts.push(t);
    t += len;
  }
  return starts;
}

export function scoreEnd(score) {
  const lastNote = score.melody[score.melody.length - 1];
  const lastChord = score.chords[score.chords.length - 1];
  const end = Math.max(
    lastNote ? lastNote.start + lastNote.dur : 0,
    lastChord ? lastChord.start + lastChord.dur : 0,
  );
  // Round up to the next bar line
  const len = measureLength(score.timeSig);
  const offset = score.pickup > 0 ? score.pickup : 0;
  if (end <= offset) return Math.max(end, offset);
  // With a pickup, the last bar is usually short by the same amount
  const intoLastBar = (end - offset) % len;
  if (offset && Math.abs(intoLastBar - (len - offset)) < 1e-6) return end;
  return offset + Math.ceil((end - offset) / len - 1e-6) * len;
}

export function quantize(t, grid = GRID) {
  return Math.round(t / grid) * grid;
}

// Quantize and reduce overlapping notes to a single melody line (highest note wins)
export function toMonophonic(notes, grid = GRID) {
  const q = notes
    .map(n => {
      const start = quantize(n.start, grid);
      const end = Math.max(start + grid, quantize(n.start + n.dur, grid));
      return { start, dur: end - start, midi: n.midi };
    })
    .sort((a, b) => a.start - b.start || b.midi - a.midi);

  const out = [];
  for (const n of q) {
    const prev = out[out.length - 1];
    if (prev && prev.start === n.start) continue; // lower note of a chord
    if (prev && prev.start + prev.dur > n.start) {
      prev.dur = n.start - prev.start;
    }
    out.push({ ...n });
  }
  // Close small gaps left by detached playing so rhythms read cleanly
  for (let i = 0; i + 1 < out.length; i++) {
    const gap = out[i + 1].start - (out[i].start + out[i].dur);
    if (gap > 0 && gap <= Math.max(grid, out[i].dur * 0.34)) out[i].dur += gap;
  }
  const last = out[out.length - 1];
  if (last) {
    const beatEnd = Math.ceil(last.start + last.dur - 1e-6);
    const gap = beatEnd - (last.start + last.dur);
    if (gap > 0 && gap <= Math.max(grid, last.dur * 0.34)) last.dur += gap;
  }
  return out.filter(n => n.dur > 0);
}

// Notes left out of the melody line — used to detect chords
export function remainderNotes(all, melody) {
  const taken = new Set(melody.map(n => `${n.start}:${n.midi}`));
  return all.filter(n => !taken.has(`${quantize(n.start)}:${n.midi}`));
}

export function mergeChords(chords) {
  const out = [];
  for (const c of chords) {
    const prev = out[out.length - 1];
    if (prev && sameChord(prev, c) && Math.abs(prev.start + prev.dur - c.start) < 1e-6) {
      prev.dur += c.dur;
    } else {
      out.push({ ...c });
    }
  }
  return out;
}

// Harmony windows: whole bars, or half bars in 4/4-like meters
function harmonyWindows(score, end, halfBars) {
  const bars = barStarts(score, end);
  const windows = [];
  const len = measureLength(score.timeSig);
  bars.forEach((start, i) => {
    const barEnd = i + 1 < bars.length ? bars[i + 1] : end;
    const barLen = barEnd - start;
    if (halfBars && barLen === len && score.timeSig[0] % 2 === 0 && score.timeSig[1] === 4) {
      windows.push({ start, end: start + barLen / 2 });
      windows.push({ start: start + barLen / 2, end: barEnd });
    } else {
      windows.push({ start, end: barEnd });
    }
  });
  return windows;
}

function overlap(aStart, aEnd, bStart, bEnd) {
  return Math.max(0, Math.min(aEnd, bEnd) - Math.max(aStart, bStart));
}

function pcWeights(notes, start, end, beatLen) {
  const w = new Array(12).fill(0);
  let lowest = null;
  for (const n of notes) {
    const o = overlap(start, end, n.start, n.start + n.dur);
    if (o <= 0) continue;
    // Notes that begin on a beat matter more than passing notes
    const onBeat = Math.abs((n.start - start) / beatLen - Math.round((n.start - start) / beatLen)) < 1e-6;
    w[mod(n.midi, 12)] += o * (onBeat ? 1.3 : 0.8) * (n.weight ?? 1);
    if (!lowest || n.midi < lowest.midi) lowest = n;
  }
  return { w, bass: lowest ? mod(lowest.midi, 12) : null };
}

function fitChord(chord, w) {
  const pcs = new Set(chordPcs(chord));
  let inside = 0;
  let outside = 0;
  for (let pc = 0; pc < 12; pc++) {
    if (pcs.has(pc)) inside += w[pc];
    else outside += w[pc];
  }
  return { inside, outside };
}

// Auto-harmonize a melody using diatonic chords and a simple Viterbi search
export function harmonize(score) {
  if (!score.melody.length) return [];
  const end = scoreEnd(score);
  const windows = harmonyWindows(score, end, false);
  const candidates = diatonicChords(score.key);
  const beatLen = 4 / score.timeSig[1];
  const tonic = candidates[0];

  const emissions = windows.map((win, wi) => {
    const { w } = pcWeights(score.melody, win.start, win.end, beatLen);
    const total = w.reduce((a, b) => a + b, 0);
    const len = win.end - win.start;
    return candidates.map(c => {
      if (total === 0) return c === tonic ? 0.05 : 0;
      const { inside, outside } = fitChord(c, w);
      let s = inside - outside * 1.1 + c.weight * len * 0.5;
      if (wi === windows.length - 1 && c === tonic) s += len; // end on the home chord
      if (wi === 0 && c === tonic) s += len * 0.4;
      return s;
    });
  });

  const TRANSITION_BONUS = {
    'V>I': 0.4, 'V7>I': 0.5, 'IV>V': 0.2, 'ii>V': 0.3, 'IV>I': 0.15, 'vi>IV': 0.1,
    'V>i': 0.4, 'V7>i': 0.5, 'iv>V': 0.2, 'VI>VII': 0.1, 'VII>i': 0.15,
    'V>IV': -0.15, 'V7>IV': -0.3,
  };
  const transition = (a, b) => {
    if (a === b) return 0.25;
    return TRANSITION_BONUS[`${a.role}>${b.role}`] ?? 0;
  };

  // Viterbi
  let scores = emissions[0].slice();
  const back = [];
  for (let i = 1; i < windows.length; i++) {
    const next = [];
    const ptr = [];
    for (let j = 0; j < candidates.length; j++) {
      let best = -Infinity;
      let arg = 0;
      for (let k = 0; k < candidates.length; k++) {
        const s = scores[k] + transition(candidates[k], candidates[j]);
        if (s > best) { best = s; arg = k; }
      }
      next.push(best + emissions[i][j]);
      ptr.push(arg);
    }
    back.push(ptr);
    scores = next;
  }
  let idx = scores.indexOf(Math.max(...scores));
  const path = [idx];
  for (let i = back.length - 1; i >= 0; i--) {
    idx = back[i][idx];
    path.unshift(idx);
  }

  return mergeChords(windows.map((win, i) => ({
    start: win.start,
    dur: win.end - win.start,
    root: candidates[path[i]].root,
    quality: candidates[path[i]].quality,
  })));
}

const DETECT_QUALITIES = ['maj', 'min', 'dom7', 'min7', 'maj7', 'dim', 'sus4'];
const QUALITY_PENALTY = { maj: 0, min: 0, dom7: 0.06, min7: 0.08, maj7: 0.1, dim: 0.12, sus4: 0.12 };

// Detect chords from accompaniment notes (the melody counts a little too)
export function detectChords(score, accompaniment) {
  const end = scoreEnd(score);
  const windows = harmonyWindows(score, end, true);
  const beatLen = 4 / score.timeSig[1];
  const notes = [
    ...accompaniment,
    ...score.melody.map(n => ({ ...n, weight: 0.35 })),
  ];
  const diatonic = new Set(diatonicChords(score.key).map(c => `${c.root}:${c.quality}`));

  const chords = [];
  let prev = null;
  for (const win of windows) {
    const { w, bass } = pcWeights(notes, win.start, win.end, beatLen);
    const total = w.reduce((a, b) => a + b, 0);
    if (total < 0.25) {
      if (prev) chords.push({ ...prev, start: win.start, dur: win.end - win.start });
      continue;
    }
    let best = null;
    let prevScore = -Infinity;
    for (let root = 0; root < 12; root++) {
      for (const quality of DETECT_QUALITIES) {
        const c = { root, quality };
        const { inside, outside } = fitChord(c, w);
        let s = (inside - outside) / total - QUALITY_PENALTY[quality];
        // Every chord tone (bar the 5th) should clearly sound, so a passing
        // melody note doesn't turn G into G7
        const missing = CHORD_QUALITIES[quality].intervals
          .filter(i => i !== 7 && w[mod(root + i, 12)] < total * 0.1).length;
        s -= missing * 0.25;
        if (bass === root) s += 0.12;
        if (diatonic.has(`${root}:${quality}`)) s += 0.05;
        if (!best || s > best.s) best = { s, root, quality };
        if (prev && sameChord(prev, c)) prevScore = s;
      }
    }
    // Hold the previous chord unless the new one is clearly better
    const pick = prev && prevScore > best.s - 0.08 ? prev : best;
    prev = { root: pick.root, quality: pick.quality };
    chords.push({ ...prev, start: win.start, dur: win.end - win.start });
  }
  return mergeChords(chords);
}

// Fill in key and chords for a freshly imported score
export function finalizeScore(score, { accompaniment = [], fileChords = null } = {}) {
  const s = { ...score, melody: score.melody.filter(n => n.dur > 0) };
  if (!s.key) s.key = detectKey(s.melody, fileChords || []);

  if (fileChords && fileChords.length) {
    s.chords = mergeChords(fileChords);
    s.chordSource = 'file';
  } else if (accompaniment.length >= 8) {
    s.chords = detectChords(s, accompaniment);
    s.chordSource = 'detected';
    s.key = detectKey(s.melody, s.chords);
  } else {
    s.chords = harmonize(s);
    s.chordSource = 'auto';
  }
  return s;
}

export function transposeScore(score, semitones) {
  if (!semitones) return score;
  return {
    ...score,
    key: transposeKey(score.key, semitones),
    melody: score.melody.map(n => ({ ...n, midi: n.midi + semitones })),
    chords: score.chords.map(c => ({ ...c, root: mod(c.root + semitones, 12) })),
  };
}

// Shift the melody by whole octaves so it best fits an instrument's range.
// costFn(midi) returns a playing cost for in-range notes.
export function fitToRange(melody, [low, high], costFn = () => 0) {
  if (!melody.length) return { notes: [], octaveShift: 0, folded: 0 };
  // Moving the whole tune costs a little per beat; folding single notes costs per note
  const totalDur = melody.reduce((s, n) => s + n.dur, 0);
  let best = null;
  for (let shift = -4; shift <= 4; shift++) {
    let cost = Math.abs(shift) * totalDur * 0.15;
    for (const n of melody) {
      const m = n.midi + shift * 12;
      cost += m < low || m > high ? 4 * n.dur + 2 : costFn(m) * n.dur;
    }
    if (!best || cost < best.cost) best = { cost, shift };
  }
  let folded = 0;
  const notes = melody.map(n => {
    let m = n.midi + best.shift * 12;
    if (m < low || m > high) folded++;
    while (m < low) m += 12;
    while (m > high) m -= 12;
    return { ...n, midi: m };
  });
  return { notes, octaveShift: best.shift, folded };
}
