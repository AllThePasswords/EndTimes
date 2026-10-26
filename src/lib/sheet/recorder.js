// Soprano (descant) recorder, baroque/English fingering.
// Music is written an octave below how it sounds, so written C4 is the lowest note.
//
// Holes: [thumb, L1, L2, L3, R1, R2, R3, R4] — 1 closed, 0 open, 0.5 half
// (a pinched thumb, or one of the two small double holes at the bottom).

import { fitToRange } from './score.js';
import { noteName } from './theory.js';

export const RECORDER_RANGE = [60, 86]; // written C4–D6

const FINGERINGS = {
  60: [1, 1, 1, 1, 1, 1, 1, 1], // C4
  61: [1, 1, 1, 1, 1, 1, 1, 0.5],
  62: [1, 1, 1, 1, 1, 1, 1, 0], // D4
  63: [1, 1, 1, 1, 1, 1, 0.5, 0],
  64: [1, 1, 1, 1, 1, 1, 0, 0], // E4
  65: [1, 1, 1, 1, 1, 0, 1, 1], // F4
  66: [1, 1, 1, 1, 0, 1, 1, 0],
  67: [1, 1, 1, 1, 0, 0, 0, 0], // G4
  68: [1, 1, 1, 0, 1, 1, 0, 0],
  69: [1, 1, 1, 0, 0, 0, 0, 0], // A4
  70: [1, 1, 0, 1, 1, 0, 0, 0],
  71: [1, 1, 0, 0, 0, 0, 0, 0], // B4
  72: [1, 0, 1, 0, 0, 0, 0, 0], // C5
  73: [0, 1, 1, 0, 0, 0, 0, 0],
  74: [0, 0, 1, 0, 0, 0, 0, 0], // D5
  75: [0, 0, 1, 1, 1, 1, 1, 0],
  76: [0.5, 1, 1, 1, 1, 1, 0, 0], // E5
  77: [0.5, 1, 1, 1, 1, 0, 1, 0],
  78: [0.5, 1, 1, 1, 0, 1, 0, 0],
  79: [0.5, 1, 1, 1, 0, 0, 0, 0], // G5
  80: [0.5, 1, 1, 0, 1, 0, 0, 0],
  81: [0.5, 1, 1, 0, 0, 0, 0, 0], // A5
  82: [0.5, 1, 1, 0, 1, 1, 1, 0],
  83: [0.5, 1, 1, 0, 1, 1, 0, 0], // B5
  84: [0.5, 1, 0, 0, 1, 1, 0, 0], // C6
  85: [0.5, 1, 0, 1, 1, 0, 1, 1],
  86: [0.5, 1, 0, 1, 1, 0, 1, 0], // D6
};

// How hard each note is for a beginner (1 easiest)
const DIFFICULTY = {
  60: 3, 61: 4, 62: 2.5, 63: 4, 64: 2, 65: 2.5, 66: 2.5, 67: 1, 68: 3, 69: 1,
  70: 2.5, 71: 1, 72: 1.2, 73: 2.5, 74: 1.2, 75: 3.5, 76: 3.5, 77: 4, 78: 4,
  79: 3.5, 80: 4.5, 81: 4, 82: 4.5, 83: 4.5, 84: 5, 85: 5.5, 86: 5.5,
};

export function recorderFingering(midi) {
  return FINGERINGS[midi] || null;
}

export function recorderDifficulty(midi) {
  return DIFFICULTY[midi] ?? 10;
}

export function describeFingering(holes) {
  const thumb = holes[0] === 1 ? 'thumb hole covered' : holes[0] === 0.5 ? 'thumb half-covered (pinch)' : 'thumb hole open';
  const left = [1, 2, 3].filter(i => holes[i]).map(i => i);
  const right = [4, 5, 6, 7].filter(i => holes[i]).map(i => `${i - 3}${holes[i] === 0.5 ? ' (half)' : ''}`);
  const parts = [thumb];
  parts.push(left.length ? `left hand ${left.join('-')}` : 'no left-hand fingers');
  if (right.length) parts.push(`right hand ${right.join('-')}`);
  return parts.join(', ');
}

export function arrangeRecorder(score) {
  const fit = fitToRange(score.melody, RECORDER_RANGE, recorderDifficulty);
  const used = [...new Set(fit.notes.map(n => n.midi))].sort((a, b) => a - b);
  const notesUsed = used.map(midi => ({
    midi,
    name: noteName(midi, score.key.fifths),
    holes: recorderFingering(midi),
    difficulty: recorderDifficulty(midi),
  }));
  const thumbHalf = notesUsed.filter(n => n.holes?.[0] === 0.5);
  const doubleHoles = notesUsed.filter(n => n.holes?.[6] === 0.5 || n.holes?.[7] === 0.5);

  const tips = [
    'Hold the recorder with your left hand on top: thumb on the back hole, first three fingers on the top three holes.',
    'Your right hand goes below: four fingers on the lower holes, thumb resting behind for support.',
    'Blow gently — like warm air on a window. Start each note with a soft “doo” on your tongue.',
    'Cover holes with the soft pads of your fingers, not the tips. A squeak usually means a hole is not fully covered.',
  ];
  if (thumbHalf.length) {
    tips.push(`High notes (${thumbHalf.map(n => n.name).join(', ')}) need a “pinched” thumb: bend your thumb so the nail half-covers the back hole, and blow a little faster.`);
  }
  if (doubleHoles.length) {
    tips.push(`${doubleHoles.map(n => n.name).join(', ')} use${doubleHoles.length === 1 ? 's' : ''} a half-covered double hole at the bottom — cover just one of the two small holes.`);
  }
  tips.push('Practise slowly with the playback at a reduced speed, then build up.');

  return {
    instrument: 'recorder',
    notes: fit.notes,
    octaveShift: fit.octaveShift,
    folded: fit.folded,
    notesUsed,
    tips,
    difficulty: fit.notes.reduce((s, n) => s + recorderDifficulty(n.midi) * n.dur, 0)
      / Math.max(1, fit.notes.reduce((s, n) => s + n.dur, 0)),
  };
}
