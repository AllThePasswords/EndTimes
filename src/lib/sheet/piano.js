// Piano: right hand plays the melody, left hand plays bass notes or chords.

import { barStarts, fitToRange, scoreEnd } from './score.js';
import { chordPcs, chordSymbol, chordKey, isBlackKey, mod, noteName } from './theory.js';

export const PIANO_RH_RANGE = [60, 84]; // middle C to C6

// Comfortable stretch (in semitones) between two fingers of one hand
const MAX_SPAN = {
  '1-2': 5, '1-3': 7, '1-4': 9, '1-5': 12,
  '2-3': 3, '2-4': 5, '2-5': 7,
  '3-4': 3, '3-5': 5,
  '4-5': 3,
};

function stretch(f1, f2) {
  const [a, b] = f1 < f2 ? [f1, f2] : [f2, f1];
  return MAX_SPAN[`${a}-${b}`];
}

// Right-hand fingering by dynamic programming over the five fingers
export function rightHandFingering(notes) {
  if (!notes.length) return [];
  const FINGERS = [1, 2, 3, 4, 5];
  const local = (midi, f) => (isBlackKey(midi) && f === 1 ? 2 : 0) + (isBlackKey(midi) && f === 5 ? 0.5 : 0);

  const step = (prev, next, f1, f2) => {
    const d = next.midi - prev.midi;
    // After a rest or a big leap the hand can move freely
    if (next.start - (prev.start + prev.dur) > 0.01 || Math.abs(d) > 12) {
      return Math.abs(f2 - 3) * 0.3;
    }
    if (d === 0) return f1 === f2 ? 0 : 1.5;
    const up = d > 0;
    const dist = Math.abs(d);
    const natural = up ? f2 > f1 : f2 < f1;
    if (natural) {
      const ideal = Math.abs(f2 - f1) * 1.8;
      const max = stretch(f1, f2);
      return Math.abs(dist - ideal) * 0.4 + (dist > max ? (dist - max) * 3 : 0);
    }
    if (f1 === f2) return 5 + dist;
    // Thumb passes under (going up) or fingers cross over the thumb (going down)
    const crossing = (up && f2 === 1 && f1 <= 4) || (!up && f1 === 1 && f2 <= 4);
    if (crossing && dist <= 4) return 2.5 + Math.abs(dist - 2) * 0.5;
    return 12;
  };

  let cost = FINGERS.map(f => local(notes[0].midi, f) + Math.abs(f - 2) * 0.1);
  const back = [];
  for (let i = 1; i < notes.length; i++) {
    const next = [];
    const ptr = [];
    for (const f2 of FINGERS) {
      let best = Infinity;
      let arg = 0;
      FINGERS.forEach((f1, k) => {
        const c = cost[k] + step(notes[i - 1], notes[i], f1, f2);
        if (c < best) { best = c; arg = k; }
      });
      next.push(best + local(notes[i].midi, f2));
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
  return path.map(i => FINGERS[i]);
}

// Close-position triad voicings for the left hand, moving as little as possible
function voiceChord(chord, prev) {
  const pcs = chordPcs(chord).slice(0, 3);
  const candidates = [];
  for (let inv = 0; inv < 3; inv++) {
    const order = [...pcs.slice(inv), ...pcs.slice(0, inv)];
    for (let base = 41; base <= 55; base++) {
      if (mod(base, 12) !== order[0]) continue;
      const v = [base];
      for (const pc of order.slice(1)) {
        let m = v[v.length - 1] + 1;
        while (mod(m, 12) !== pc) m++;
        v.push(m);
      }
      candidates.push(v);
    }
  }
  const target = prev || [48, 52, 55];
  const centre = v => Math.abs(v[0] - 48) * 0.3;
  let best = null;
  for (const v of candidates) {
    const moveCost = v.reduce((s, m, i) => s + Math.abs(m - target[i]), 0) + centre(v)
      + (v[0] < 43 ? 3 : 0) + (v[2] > 60 ? 3 : 0);
    if (!best || moveCost < best.cost) best = { v, cost: moveCost };
  }
  return best.v;
}

function bassNote(chord) {
  let m = 36 + chord.root;
  if (m < 41) m += 12; // keep it between F2 and E3
  return m;
}

// Left-hand part: one note/chord per chord, re-struck at every bar line
function leftHand(score, style) {
  if (style === 'none' || !score.chords.length) return [];
  const end = scoreEnd(score);
  const bars = [...barStarts(score, end), end];
  const out = [];
  let prev = null;
  for (const c of score.chords) {
    const voicing = style === 'bass' ? [bassNote(c)] : voiceChord(c, prev);
    prev = style === 'bass' ? prev : voicing;
    let t = c.start;
    const cEnd = c.start + c.dur;
    while (t < cEnd - 1e-6) {
      const nextBar = bars.find(b => b > t + 1e-6) ?? cEnd;
      const segEnd = Math.min(cEnd, nextBar);
      out.push({ start: t, dur: segEnd - t, midis: voicing });
      t = segEnd;
    }
  }
  return out;
}

export function arrangePiano(score, { leftHandStyle = 'chords' } = {}) {
  const cost = m => (isBlackKey(m) ? 0.4 : 0) + Math.abs(m - 67) * 0.02;
  const fit = fitToRange(score.melody, PIANO_RH_RANGE, cost);
  const fingers = rightHandFingering(fit.notes);
  const rh = fit.notes.map((n, i) => ({ ...n, finger: fingers[i] }));
  const lh = leftHand(score, leftHandStyle);

  const chordsUsed = [];
  const seen = new Set();
  let prev = null;
  for (const c of score.chords) {
    const voicing = voiceChord(c, prev);
    prev = voicing;
    if (seen.has(chordKey(c))) continue;
    seen.add(chordKey(c));
    chordsUsed.push({
      ...c,
      symbol: chordSymbol(c, score.key.fifths, true),
      voicing: leftHandStyle === 'bass' ? [bassNote(c)] : voicing,
      noteNames: (leftHandStyle === 'bass' ? [bassNote(c)] : voicing).map(m => noteName(m, score.key.fifths)),
    });
  }

  const first = rh[0];
  const tips = [
    'Find middle C: it is the white key just left of the pair of black keys nearest the middle of the keyboard.',
    first
      ? `Right hand starts with finger ${first.finger} on ${noteName(first.midi, score.key.fifths)}. Fingers are numbered thumb = 1 to little finger = 5.`
      : 'Fingers are numbered thumb = 1 to little finger = 5.',
    'The small numbers above the treble notes are suggested right-hand fingers.',
  ];
  if (leftHandStyle === 'chords') {
    tips.push('Left hand plays the chord shown below each chord name: little finger (5) on the lowest note, middle finger (3) in the middle, thumb (1) on top.');
  } else if (leftHandStyle === 'bass') {
    tips.push('Left hand plays one bass note (the chord’s root) each time the chord changes and at the start of every bar.');
  }
  tips.push('Practise each hand on its own first, then put them together slowly.');

  const blackShare = rh.filter(n => isBlackKey(n.midi)).length / Math.max(1, rh.length);
  return {
    instrument: 'piano',
    notes: rh,
    leftHand: lh,
    leftHandStyle,
    octaveShift: fit.octaveShift,
    folded: fit.folded,
    chordsUsed,
    tips,
    difficulty: blackShare * 4 + chordsUsed.filter(c => c.voicing.some(isBlackKey)).length * 0.3,
  };
}
