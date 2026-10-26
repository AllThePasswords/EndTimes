// Build ABC notation (rendered by abcjs) from arranged parts.
// Internally everything is counted in sixteenth notes so the arithmetic stays exact.

import { barStarts, scoreEnd } from './score.js';
import {
  LETTERS, chordSymbol, formatSpelling, keySignatureAlters, pcName, spellMidi, tonicPc,
} from './theory.js';

const T = q => Math.round(q * 4);
const LENGTHS = [16, 12, 8, 6, 4, 3, 2, 1];
const ACC = { '-2': '__', '-1': '_', 0: '=', 1: '^', 2: '^^' };

function beatLength16(timeSig) {
  const [beats, unit] = timeSig;
  // Compound meters (6/8, 9/8, 12/8) group in dotted quarters
  if (unit === 8 && beats % 3 === 0 && beats > 3) return 6;
  return 16 / unit;
}

function abcPitch({ letter, octave }) {
  const name = LETTERS[letter];
  if (octave >= 5) return name.toLowerCase() + "'".repeat(octave - 5);
  return name + ','.repeat(Math.max(0, 4 - octave));
}

function lengthSuffix(n) {
  return n === 1 ? '' : String(n);
}

// Split [pos, pos + len) into note values that read well: never cross a beat
// unless the note starts on one.
function splitDuration(pos, len, beat) {
  const pieces = [];
  while (len > 0) {
    const inBeat = pos % beat;
    let pick = 1;
    for (const d of LENGTHS) {
      if (d > len) continue;
      if (inBeat !== 0 && inBeat + d > beat) continue;
      pick = d;
      break;
    }
    pieces.push(pick);
    pos += pick;
    len -= pick;
  }
  return pieces;
}

function keyField(key) {
  return pcName(tonicPc(key), key.fifths, false) + (key.mode === 'minor' ? 'm' : '');
}

// Segment a voice into notes and rests that each sit inside one bar (and one chord)
function segments(notes, bars, end, splits) {
  const cuts = [...new Set([...bars, ...splits, end])].sort((a, b) => a - b);
  const segs = [];
  let t = 0;
  const pushSpan = (s, e, ev) => {
    let first = true;
    for (let i = 0; i < cuts.length && s < e; i++) {
      const cut = cuts[i];
      if (cut <= s) continue;
      const segEnd = Math.min(cut, e);
      segs.push({ s, e: segEnd, ev, first, last: segEnd === e });
      first = false;
      s = segEnd;
    }
  };
  for (const ev of notes) {
    const s = Math.max(T(ev.start), t);
    const e = Math.min(T(ev.start + ev.dur), end);
    if (e <= s) continue;
    if (s > t) pushSpan(t, s, null);
    pushSpan(s, e, ev);
    t = e;
  }
  if (t < end) pushSpan(t, end, null);
  return segs;
}

/**
 * voices: [{ id, name, clef, notes: [{ start, dur, midi | midis, finger? }], showFingers, showNames, chords }]
 */
export function buildAbc({ score, voices, measuresPerLine = 4, title, subtitle }) {
  const fifths = score.key.fifths;
  const keyAlters = keySignatureAlters(fifths);
  const end = T(scoreEnd(score));
  const bars = barStarts(score, scoreEnd(score)).map(T);
  const beat = beatLength16(score.timeSig);

  const header = [
    'X:1',
    `T:${title ?? score.title}`,
    subtitle ? `T:${subtitle}` : null,
    score.credit ? `C:${score.credit}` : null,
    `M:${score.timeSig[0]}/${score.timeSig[1]}`,
    'L:1/16',
    `Q:1/4=${Math.round(score.bpm)}`,
    voices.length > 1 ? `%%score {${voices.map(v => v.id).join(' | ')}}` : null,
    `K:${keyField(score.key)}`,
  ].filter(Boolean);

  const body = [];
  if (voices.length > 1 || voices[0].clef !== 'treble') {
    for (const v of voices) {
      body.push(`V:${v.id} clef=${v.clef}${v.name ? ` name="${v.name}"` : ''}`);
    }
  }

  // Bars per line; the pickup bar rides along with the first line
  const lineStarts = [0];
  const firstLine = measuresPerLine + (score.pickup > 0 ? 1 : 0);
  for (let i = firstLine; i < bars.length; i += measuresPerLine) lineStarts.push(i);

  const rendered = voices.map(v => {
    const chordStarts = v.chords ? score.chords.map(c => T(c.start)) : [];
    const segs = segments(v.notes, bars, end, chordStarts);
    const chordAt = new Map(v.chords ? score.chords.map(c => [T(c.start), c]) : []);

    // Group segments by bar
    const barTokens = bars.map(() => ({ music: [], words: [] }));
    let barIdx = 0;
    let accState = null;
    for (const seg of segs) {
      while (barIdx + 1 < bars.length && seg.s >= bars[barIdx + 1]) barIdx++;
      const bar = barTokens[barIdx];
      if (!bar.music.length) accState = new Map();
      const midis = seg.ev ? (seg.ev.midis || [seg.ev.midi]) : null;
      const pieces = splitDuration(seg.s - bars[barIdx], seg.e - seg.s, beat);
      let pos = seg.s;
      pieces.forEach((len, pi) => {
        let tok = '';
        if ((pos - bars[barIdx]) % beat === 0 && bar.music.length) tok += ' ';
        const chord = chordAt.get(pos);
        if (chord) tok += `"${chordSymbol(chord, fifths, false)}"`;
        const isFirst = seg.first && pi === 0;
        if (!midis) {
          tok += `z${lengthSuffix(len)}`;
        } else {
          if (isFirst && v.showFingers && seg.ev.finger) tok += `!${seg.ev.finger}!`;
          const pitches = midis.map(m => {
            const sp = spellMidi(m, fifths);
            const id = `${sp.letter}${sp.octave}`;
            const current = accState.has(id) ? accState.get(id) : keyAlters[sp.letter];
            let p = '';
            if (sp.alter !== current) {
              p += ACC[sp.alter];
              accState.set(id, sp.alter);
            }
            return p + abcPitch(sp);
          });
          tok += (pitches.length > 1 ? `[${pitches.join('')}]` : pitches[0]) + lengthSuffix(len);
          const tied = pi < pieces.length - 1 || !seg.last;
          if (tied) tok += '-';
          if (v.showNames) {
            bar.words.push(isFirst ? formatSpelling(spellMidi(midis[midis.length - 1], fifths)) : '_');
          }
        }
        bar.music.push(tok);
        pos += len;
      });
    }
    return barTokens;
  });

  lineStarts.forEach((startBar, li) => {
    const endBar = li + 1 < lineStarts.length ? lineStarts[li + 1] : bars.length;
    voices.forEach((v, vi) => {
      const bt = rendered[vi].slice(startBar, endBar);
      const music = bt.map((b, i) => {
        const isFinal = startBar + i === bars.length - 1;
        return `${b.music.join('')} ${isFinal ? '|]' : '|'}`;
      }).join(' ');
      body.push(voices.length > 1 || voices[0].clef !== 'treble' ? `[V:${v.id}] ${music}` : music);
      if (v.showNames) {
        const words = bt.flatMap(b => b.words);
        if (words.length) body.push(`w: ${words.join(' ')}`);
      }
    });
  });

  return [...header, ...body].join('\n');
}
