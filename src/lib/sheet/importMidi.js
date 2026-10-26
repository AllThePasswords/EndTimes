import { Midi } from '@tonejs/midi';
import { toMonophonic, remainderNotes, finalizeScore } from './score.js';

const MELODY_NAME = /melod|vocal|voice|lead|sing|tune|solo|flute|recorder|right/i;

function describeTrack(track, index, ppq) {
  const notes = track.notes.map(n => ({
    start: n.ticks / ppq,
    dur: n.durationTicks / ppq,
    midi: n.midi,
  }));
  const avgPitch = notes.length ? notes.reduce((s, n) => s + n.midi, 0) / notes.length : 0;
  const onsets = new Set(notes.map(n => Math.round(n.start * 4)));
  return {
    index,
    name: track.name?.trim() || track.instrument?.name || `Track ${index + 1}`,
    instrument: track.instrument?.name || '',
    percussion: Boolean(track.instrument?.percussion) || track.channel === 9,
    noteCount: notes.length,
    avgPitch,
    monophony: notes.length ? onsets.size / notes.length : 0,
    notes,
  };
}

function guessMelodyTrack(tracks) {
  const pitched = tracks.filter(t => !t.percussion && t.noteCount > 0);
  if (!pitched.length) return null;
  const named = pitched.find(t => MELODY_NAME.test(t.name));
  if (named) return named.index;
  let best = null;
  for (const t of pitched) {
    const score = t.avgPitch + t.monophony * 15 + Math.log2(t.noteCount + 1) * 2;
    if (!best || score > best.score) best = { score, index: t.index };
  }
  return best.index;
}

export function parseMidiFile(arrayBuffer) {
  const midi = new Midi(arrayBuffer);
  const ppq = midi.header.ppq;
  const tracks = midi.tracks.map((t, i) => describeTrack(t, i, ppq));
  if (!tracks.some(t => !t.percussion && t.noteCount > 0)) {
    throw new Error('This MIDI file has no pitched notes.');
  }
  const ts = midi.header.timeSignatures[0]?.timeSignature;
  return {
    title: midi.header.name?.trim() || midi.name?.trim() || '',
    bpm: Math.round(midi.header.tempos[0]?.bpm || 100),
    timeSig: ts && ts[0] > 0 ? [ts[0], ts[1]] : [4, 4],
    tracks,
    melodyTrack: guessMelodyTrack(tracks),
  };
}

// Build a Score from parsed MIDI using one track as the melody
export function midiToScore(parsed, melodyTrack = parsed.melodyTrack, title) {
  const melodySource = parsed.tracks[melodyTrack];
  const melody = toMonophonic(melodySource.notes);

  // Start the music at the first note, keeping bar alignment
  const barLen = parsed.timeSig[0] * (4 / parsed.timeSig[1]);
  const firstStart = melody.length ? melody[0].start : 0;
  const offset = Math.floor(firstStart / barLen + 1e-6) * barLen;
  const shift = n => ({ ...n, start: n.start - offset });

  const accompaniment = [
    ...remainderNotes(melodySource.notes, melody),
    ...parsed.tracks
      .filter(t => t.index !== melodyTrack && !t.percussion)
      .flatMap(t => t.notes),
  ].map(shift).filter(n => n.start + n.dur > 0);

  return finalizeScore({
    title: title || parsed.title || 'Untitled',
    credit: '',
    bpm: parsed.bpm,
    timeSig: parsed.timeSig,
    pickup: 0,
    melody: melody.map(shift),
    chords: [],
  }, { accompaniment });
}
