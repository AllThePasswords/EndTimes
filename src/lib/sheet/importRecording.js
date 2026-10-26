import { freqToMidi } from './theory.js';
import { finalizeScore } from './score.js';

// Turn detected pitch events ({ time, duration, frequency } in seconds) into a Score.
// Humming is loose, so notes snap to an eighth-note grid at the chosen tempo.
export function pitchEventsToScore(events, { bpm = 100, title = 'My melody', timeSig = [4, 4] } = {}) {
  const grid = 0.5;
  const beatsPerSecond = bpm / 60;
  const raw = events
    .filter(e => e.frequency > 0 && e.duration > 0)
    .map(e => ({
      start: e.time * beatsPerSecond,
      end: (e.time + e.duration) * beatsPerSecond,
      midi: freqToMidi(e.frequency),
    }))
    .sort((a, b) => a.start - b.start);

  // Fix single-note octave jumps (a common pitch-detection glitch)
  for (let i = 1; i < raw.length - 1; i++) {
    const [a, b, c] = [raw[i - 1], raw[i], raw[i + 1]];
    if (Math.abs(a.midi - c.midi) <= 2 && Math.abs(b.midi - a.midi) >= 11 && b.end - b.start < grid * 1.5) {
      b.midi += b.midi > a.midi ? -12 : 12;
    }
  }

  // Join consecutive detections of the same pitch with only a small gap
  const joined = [];
  for (const n of raw) {
    const prev = joined[joined.length - 1];
    if (prev && prev.midi === n.midi && n.start - prev.end < grid * 0.5) {
      prev.end = Math.max(prev.end, n.end);
    } else {
      joined.push({ ...n });
    }
  }

  const melody = [];
  for (const n of joined) {
    let start = Math.round(n.start / grid) * grid;
    const prev = melody[melody.length - 1];
    if (prev && start < prev.start + prev.dur) {
      if (start <= prev.start) {
        if (n.end - n.start <= grid * 0.6) continue; // drop blips that collide
        start = prev.start + grid;
      }
      prev.dur = start - prev.start;
    }
    const end = Math.max(start + grid, Math.round(n.end / grid) * grid);
    melody.push({ start, dur: end - start, midi: n.midi });
  }

  const offset = melody.length ? melody[0].start : 0;
  return finalizeScore({
    title,
    credit: 'Recorded melody',
    bpm,
    timeSig,
    pickup: 0,
    melody: melody.map(n => ({ ...n, start: n.start - offset })).filter(n => n.dur > 0),
    chords: [],
  });
}
