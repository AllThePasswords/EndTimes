// One entry point for the UI: score + options → arrangement + ABC notation.

import { buildAbc } from './abc.js';
import { arrangePiano } from './piano.js';
import { arrangeRecorder } from './recorder.js';
import { arrangeUkulele } from './ukulele.js';
import { transposeScore } from './score.js';
import { keyName } from './theory.js';

export const INSTRUMENTS = [
  { id: 'piano', label: 'Piano', program: 0 },
  { id: 'recorder', label: 'Recorder', program: 74, midiTranspose: 12 },
  { id: 'ukulele', label: 'Ukulele', program: 24 },
];

export function arrange(score, instrument, options = {}) {
  const { transpose = 0, leftHandStyle = 'chords', showNames = true, showFingers = true } = options;
  const s = transposeScore(score, transpose);

  if (instrument === 'piano') {
    const part = arrangePiano(s, { leftHandStyle });
    const voices = [{
      id: 'RH', name: 'R.H.', clef: 'treble', notes: part.notes,
      showFingers, showNames, chords: true,
    }];
    if (leftHandStyle !== 'none') {
      voices.push({ id: 'LH', name: 'L.H.', clef: 'bass', notes: part.leftHand });
    }
    return { score: s, part, abc: buildAbc({ score: s, voices }) };
  }

  if (instrument === 'recorder') {
    const part = arrangeRecorder(s);
    const abc = buildAbc({
      score: s,
      subtitle: 'Soprano recorder',
      voices: [{ id: 'M', clef: 'treble', notes: part.notes, showNames, chords: true }],
    });
    return { score: s, part, abc };
  }

  const part = arrangeUkulele(s);
  const abc = buildAbc({
    score: s,
    subtitle: 'Ukulele (GCEA)',
    voices: [{ id: 'M', clef: 'treble', notes: part.notes, showNames, chords: true }],
  });
  return { score: s, part, abc };
}

// Try every key from 5 semitones down to 6 up and rank them for one instrument
export function suggestKeys(score, instrument) {
  const results = [];
  for (let t = -5; t <= 6; t++) {
    const s = transposeScore(score, t);
    let difficulty;
    if (instrument === 'piano') difficulty = arrangePiano(s).difficulty;
    else if (instrument === 'recorder') {
      const p = arrangeRecorder(s);
      difficulty = p.difficulty + p.folded * 0.5;
    } else {
      const p = arrangeUkulele(s);
      difficulty = p.difficulty + p.folded * 0.2;
    }
    // Small preference for staying close to the original key
    results.push({ transpose: t, key: s.key, name: keyName(s.key), difficulty: difficulty + Math.abs(t) * 0.02 });
  }
  return results.sort((a, b) => a.difficulty - b.difficulty);
}
