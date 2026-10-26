import { unzipSync, strFromU8 } from 'fflate';
import { toMonophonic, remainderNotes, finalizeScore, measureLength } from './score.js';

const STEP_PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

// MusicXML <kind> values mapped to our chord qualities
const KIND_MAP = {
  major: 'maj', minor: 'min', dominant: 'dom7', 'major-seventh': 'maj7',
  'minor-seventh': 'min7', diminished: 'dim', 'diminished-seventh': 'dim7',
  'half-diminished': 'm7b5', augmented: 'aug', 'suspended-second': 'sus2',
  'suspended-fourth': 'sus4', 'major-sixth': 'maj6', 'minor-sixth': 'min6',
  'dominant-ninth': 'dom7', 'dominant-11th': 'dom7', 'dominant-13th': 'dom7',
  'major-ninth': 'maj7', 'minor-ninth': 'min7', 'minor-11th': 'min7',
  'minor-13th': 'min7', 'augmented-seventh': 'aug', power: 'maj',
  'major-minor': 'min', 'Neapolitan': 'maj', 'Italian': 'dom7',
  'French': 'dom7', 'German': 'dom7', 'Tristan': 'm7b5',
};

const child = (el, name) => el?.getElementsByTagName(name)[0] || null;
const text = (el, name) => child(el, name)?.textContent?.trim() ?? null;
const num = (el, name, fallback = null) => {
  const t = text(el, name);
  return t === null || t === '' || Number.isNaN(Number(t)) ? fallback : Number(t);
};
const directChildren = el => Array.from(el.children);

export function unzipMxl(arrayBuffer) {
  const files = unzipSync(new Uint8Array(arrayBuffer));
  const container = files['META-INF/container.xml'];
  if (container) {
    const doc = new DOMParser().parseFromString(strFromU8(container), 'application/xml');
    const path = doc.getElementsByTagName('rootfile')[0]?.getAttribute('full-path');
    if (path && files[path]) return strFromU8(files[path]);
  }
  const name = Object.keys(files).find(f => !f.startsWith('META-INF') && /\.(musicxml|xml)$/i.test(f));
  if (!name) throw new Error('No MusicXML score found inside this .mxl file.');
  return strFromU8(files[name]);
}

function parsePart(partEl) {
  const notes = [];
  const harmonies = [];
  let divisions = 1;
  let timeSig = null;
  let key = null;
  let bpm = null;
  let pickup = 0;
  let measureStart = 0;
  let currentTimeSig = [4, 4];
  const lastByVoice = new Map();

  directChildren(partEl).filter(m => m.tagName === 'measure').forEach((measure, mi) => {
    let cursor = measureStart;
    let maxPos = measureStart;
    let lastStart = measureStart;

    for (const el of directChildren(measure)) {
      switch (el.tagName) {
        case 'attributes': {
          divisions = num(el, 'divisions', divisions);
          const time = child(el, 'time');
          if (time && num(time, 'beats')) {
            currentTimeSig = [num(time, 'beats'), num(time, 'beat-type', 4)];
            if (!timeSig) timeSig = currentTimeSig;
          }
          const k = child(el, 'key');
          if (k && !key && num(k, 'fifths') !== null) {
            key = { fifths: num(k, 'fifths'), mode: text(k, 'mode') === 'minor' ? 'minor' : 'major' };
          }
          break;
        }
        case 'direction': {
          const sound = child(el, 'sound');
          const tempo = sound?.getAttribute('tempo');
          if (!bpm && tempo) bpm = Number(tempo);
          if (!bpm) {
            const perMinute = num(el, 'per-minute');
            if (perMinute) bpm = perMinute;
          }
          break;
        }
        case 'sound': {
          const tempo = el.getAttribute('tempo');
          if (!bpm && tempo) bpm = Number(tempo);
          break;
        }
        case 'harmony': {
          const root = child(el, 'root');
          const step = text(root, 'root-step');
          if (!step) break;
          const kind = text(el, 'kind') || 'major';
          if (kind === 'none') break;
          const offset = num(el, 'offset', 0) / divisions;
          harmonies.push({
            start: cursor + offset,
            root: (STEP_PC[step] + num(root, 'root-alter', 0) + 12) % 12,
            quality: KIND_MAP[kind] || 'maj',
          });
          break;
        }
        case 'backup':
          cursor -= num(el, 'duration', 0) / divisions;
          break;
        case 'forward':
          cursor += num(el, 'duration', 0) / divisions;
          maxPos = Math.max(maxPos, cursor);
          break;
        case 'note': {
          if (child(el, 'grace') || child(el, 'cue')) break;
          const dur = num(el, 'duration', 0) / divisions;
          const isChord = Boolean(child(el, 'chord'));
          const start = isChord ? lastStart : cursor;
          if (!isChord) {
            lastStart = cursor;
            cursor += dur;
            maxPos = Math.max(maxPos, cursor);
          }
          const pitch = child(el, 'pitch');
          if (!pitch || child(el, 'rest')) break;
          const midi = (num(pitch, 'octave', 4) + 1) * 12
            + STEP_PC[text(pitch, 'step')] + Math.round(num(pitch, 'alter', 0));
          const voice = `${text(el, 'staff') || '1'}/${text(el, 'voice') || '1'}`;

          // Tied notes: extend the previous note instead of starting a new one
          const ties = Array.from(el.getElementsByTagName('tie')).map(t => t.getAttribute('type'));
          const prevTied = lastByVoice.get(`${voice}:${midi}`);
          if (ties.includes('stop') && prevTied && Math.abs(prevTied.start + prevTied.dur - start) < 1e-6) {
            prevTied.dur += dur;
            break;
          }
          const note = { start, dur, midi, voice, staff: Number(text(el, 'staff') || 1) };
          notes.push(note);
          lastByVoice.set(`${voice}:${midi}`, note);
          break;
        }
        default:
          break;
      }
    }

    const full = measureLength(currentTimeSig);
    const actual = maxPos - measureStart;
    if (mi === 0 && actual > 0 && actual < full - 1e-6) pickup = actual;
    measureStart += mi === 0 && pickup ? pickup : Math.max(actual, full);
  });

  return { notes, harmonies, timeSig, key, bpm, pickup };
}

export function parseMusicXml(xmlText) {
  const doc = new DOMParser().parseFromString(xmlText, 'application/xml');
  if (doc.getElementsByTagName('parsererror').length) {
    throw new Error('That file is not valid MusicXML.');
  }
  if (doc.documentElement.tagName === 'score-timewise') {
    throw new Error('Timewise MusicXML is not supported — export as “partwise” MusicXML instead.');
  }
  const names = new Map(
    Array.from(doc.getElementsByTagName('score-part')).map(sp => [sp.getAttribute('id'), text(sp, 'part-name')]),
  );
  const parts = Array.from(doc.getElementsByTagName('part')).map((p, index) => {
    const parsed = parsePart(p);
    return {
      index,
      name: names.get(p.getAttribute('id')) || `Part ${index + 1}`,
      noteCount: parsed.notes.length,
      ...parsed,
    };
  });
  if (!parts.some(p => p.noteCount > 0)) throw new Error('No notes found in this score.');

  const title = text(doc.documentElement, 'work-title')
    || text(doc.documentElement, 'movement-title')
    || '';
  const first = parts.find(p => p.noteCount > 0);
  return {
    title,
    parts,
    melodyPart: first.index,
  };
}

export function musicXmlToScore(parsed, melodyPart = parsed.melodyPart, title) {
  const part = parsed.parts[melodyPart];
  // Melody is the top line of the first staff
  const staffOne = part.notes.filter(n => n.staff === 1);
  const melody = toMonophonic(staffOne.length ? staffOne : part.notes);
  const accompaniment = [
    ...remainderNotes(part.notes, melody),
    ...parsed.parts.filter(p => p.index !== melodyPart).flatMap(p => p.notes),
  ];
  const withHarmony = part.harmonies.length ? part : parsed.parts.find(p => p.harmonies.length);
  const fileChords = withHarmony ? harmoniesToChords(withHarmony.harmonies, melody) : null;

  return finalizeScore({
    title: title || parsed.title || 'Untitled',
    credit: '',
    bpm: Math.round(part.bpm || parsed.parts.find(p => p.bpm)?.bpm || 100),
    timeSig: part.timeSig || [4, 4],
    pickup: part.pickup,
    key: part.key,
    melody,
    chords: [],
  }, { accompaniment, fileChords });
}

function harmoniesToChords(harmonies, melody) {
  const sorted = harmonies.slice().sort((a, b) => a.start - b.start);
  const last = melody[melody.length - 1];
  const end = last ? last.start + last.dur : sorted[sorted.length - 1].start + 4;
  return sorted.map((h, i) => ({
    ...h,
    dur: (i + 1 < sorted.length ? sorted[i + 1].start : Math.max(end, h.start + 1)) - h.start,
  })).filter(c => c.dur > 0);
}
