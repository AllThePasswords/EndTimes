import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import './sheet.css';
import AbcNotation from './AbcNotation.jsx';
import SheetSourcePicker from './SheetSourcePicker.jsx';
import PianoPanel from './PianoPanel.jsx';
import RecorderPanel from './RecorderPanel.jsx';
import UkulelePanel from './UkulelePanel.jsx';
import { useAbcPlayer } from '../../hooks/useAbcPlayer.js';
import { arrange, suggestKeys, INSTRUMENTS } from '../../lib/sheet/arrange.js';
import { parseMidiFile, midiToScore } from '../../lib/sheet/importMidi.js';
import { parseMusicXml, musicXmlToScore, unzipMxl } from '../../lib/sheet/importMusicXml.js';
import { pitchEventsToScore } from '../../lib/sheet/importRecording.js';
import { loadDemo } from '../../lib/sheet/demos.js';
import { barStarts, measureLength, scoreEnd } from '../../lib/sheet/score.js';
import { detectPitches } from '../../lib/pitchDetect.js';
import { keyName, keySignatureText } from '../../lib/sheet/theory.js';
import { BPM as STUDIO_BPM } from '../../lib/constants.js';

const STORAGE_KEY = 'endtimes-sheet-last';
const SPEEDS = [0.5, 0.75, 1];

function loadLastScore() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function baseName(fileName) {
  return fileName.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
}

const CHORD_SOURCE_TEXT = {
  file: 'Chords from the file',
  detected: 'Chords worked out from the accompaniment',
  auto: 'Chords suggested automatically',
};

export default function SheetMusicPage({ songs, onBack }) {
  const [score, setScore] = useState(loadLastScore);
  const [source, setSource] = useState(null);
  const [picking, setPicking] = useState(() => !loadLastScore());
  const [instrument, setInstrument] = useState('piano');
  const [transpose, setTranspose] = useState(0);
  const [leftHandStyle, setLeftHandStyle] = useState('chords');
  const [showNames, setShowNames] = useState(true);
  const [showFingers, setShowFingers] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState(null);
  const tuneRef = useRef(null);
  const { play, stop, isPlaying, status } = useAbcPlayer();

  useEffect(() => {
    try {
      if (score) localStorage.setItem(STORAGE_KEY, JSON.stringify(score));
    } catch {
      // Storage full or unavailable
    }
  }, [score]);

  const result = useMemo(
    () => (score ? arrange(score, instrument, { transpose, leftHandStyle, showNames, showFingers }) : null),
    [score, instrument, transpose, leftHandStyle, showNames, showFingers],
  );
  const bestKey = useMemo(() => (score ? suggestKeys(score, instrument)[0] : null), [score, instrument]);

  // Any change to the music stops playback
  useEffect(() => stop, [result, stop]);

  const handleRender = useCallback((tune) => { tuneRef.current = tune; }, []);

  const applyScore = useCallback((next, nextSource) => {
    setScore(next);
    setSource(nextSource);
    setTranspose(0);
    setPicking(false);
    setError(null);
    setBusy(null);
  }, []);

  const fail = useCallback((err) => {
    console.error(err);
    setBusy(null);
    setError(err?.message || 'Something went wrong reading that song.');
  }, []);

  const handleFile = useCallback(async (file) => {
    setError(null);
    setBusy(`Reading ${file.name}`);
    try {
      const buf = await file.arrayBuffer();
      const name = file.name.toLowerCase();
      const title = baseName(file.name);
      if (/\.(mid|midi|kar)$/.test(name)) {
        const parsed = parseMidiFile(buf);
        const s = midiToScore(parsed, parsed.melodyTrack, parsed.title || title);
        applyScore(s, { kind: 'midi', parsed, melodyIndex: parsed.melodyTrack });
      } else if (/\.(musicxml|xml|mxl)$/.test(name)) {
        const xml = name.endsWith('.mxl') ? unzipMxl(buf) : new TextDecoder().decode(buf);
        const parsed = parseMusicXml(xml);
        const s = musicXmlToScore(parsed, parsed.melodyPart, parsed.title || title);
        applyScore(s, { kind: 'musicxml', parsed, melodyIndex: parsed.melodyPart });
      } else {
        throw new Error('Please choose a MIDI (.mid) or MusicXML (.musicxml, .mxl) file.');
      }
    } catch (err) {
      fail(err);
    }
  }, [applyScore, fail]);

  const handleRecording = useCallback(async (blob) => {
    setError(null);
    setBusy('Listening for notes');
    try {
      const events = await detectPitches(blob);
      if (!events.length) throw new Error('No clear notes were heard. Try humming louder, closer to the microphone.');
      applyScore(pitchEventsToScore(events, { bpm: 100 }), { kind: 'recording', events, bpm: 100 });
    } catch (err) {
      fail(err);
    }
  }, [applyScore, fail]);

  const handleTrack = useCallback((song, track) => {
    try {
      const s = pitchEventsToScore(track.pitchData, { bpm: STUDIO_BPM, title: `${song.name} — ${track.name}` });
      applyScore(s, { kind: 'recording', events: track.pitchData, bpm: STUDIO_BPM });
    } catch (err) {
      fail(err);
    }
  }, [applyScore, fail]);

  const handleDemo = useCallback((id) => {
    applyScore(loadDemo(id), { kind: 'demo' });
  }, [applyScore]);

  const changeMelodyPart = (index) => {
    const title = score.title;
    const next = source.kind === 'midi'
      ? midiToScore(source.parsed, index, title)
      : musicXmlToScore(source.parsed, index, title);
    setScore(next);
    setSource({ ...source, melodyIndex: index });
  };

  const changeHumTempo = (bpm) => {
    setScore(pitchEventsToScore(source.events, { bpm, title: score.title }));
    setSource({ ...source, bpm });
  };

  const inst = INSTRUMENTS.find(i => i.id === instrument);
  const togglePlay = () => {
    if (isPlaying) {
      stop();
      return;
    }
    play(tuneRef.current, {
      program: inst.program,
      midiTranspose: inst.midiTranspose || 0,
      chordsOff: instrument === 'piano',
      qpm: Math.round(result.score.bpm * speed),
    });
  };

  const parts = source?.kind === 'midi'
    ? source.parsed.tracks.filter(t => !t.percussion && t.noteCount > 0)
    : source?.kind === 'musicxml'
      ? source.parsed.parts.filter(p => p.noteCount > 0)
      : [];

  const header = (
    <header className="sheet-header">
      <button className="btn btn-ghost btn-sm" onClick={onBack} aria-label="Back to songs">
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M9 2L4 7l5 5" />
        </svg>
      </button>
      {score && !picking ? (
        <input
          className="sheet-title-input"
          value={score.title}
          onChange={(e) => setScore({ ...score, title: e.target.value })}
          aria-label="Song title"
        />
      ) : (
        <h1 className="sheet-title">Sheet Music</h1>
      )}
      {score && !picking && (
        <div className="sheet-header-actions">
          <button className="btn btn-secondary btn-sm" onClick={() => { stop(); setPicking(true); }}>Change song</button>
          <button className="btn btn-secondary btn-sm" onClick={() => window.print()}>Print / PDF</button>
        </div>
      )}
    </header>
  );

  if (picking || !score) {
    return (
      <div className="sheet-page">
        {header}
        <main className="sheet-main" id="main">
          <SheetSourcePicker
            songs={songs}
            busy={busy}
            error={error}
            onFile={handleFile}
            onRecording={handleRecording}
            onTrack={handleTrack}
            onDemo={handleDemo}
            onCancel={score ? () => setPicking(false) : null}
          />
        </main>
      </div>
    );
  }

  const s = result.score;
  // Count full bars; a pickup and its matching short last bar make one
  const bars = s.pickup > 0
    ? Math.round((scoreEnd(s) - s.pickup) / measureLength(s.timeSig))
    : barStarts(s, scoreEnd(s)).length;
  const { part } = result;
  const rangeNote = [
    part.octaveShift ? `Moved ${part.octaveShift > 0 ? 'up' : 'down'} ${Math.abs(part.octaveShift) === 1 ? 'an octave' : `${Math.abs(part.octaveShift)} octaves`} to suit the ${inst.label.toLowerCase()}.` : null,
    part.folded ? `${part.folded} note${part.folded === 1 ? ' was' : 's were'} moved by an octave to stay in range.` : null,
  ].filter(Boolean).join(' ');

  return (
    <div className="sheet-page">
      {header}
      <main className="sheet-main" id="main">
        <section className="sheet-summary" aria-label="Song details">
          <dl className="sheet-facts">
            <div><dt>Key</dt><dd>{keyName(s.key)}</dd></div>
            <div><dt>Time</dt><dd>{s.timeSig[0]}/{s.timeSig[1]}</dd></div>
            <div><dt>Tempo</dt><dd>{s.bpm} BPM</dd></div>
            <div><dt>Bars</dt><dd>{bars}</dd></div>
          </dl>
          <div className="sheet-summary-extra">
            {CHORD_SOURCE_TEXT[s.chordSource] && <span className="badge badge-muted">{CHORD_SOURCE_TEXT[s.chordSource]}</span>}
            {parts.length > 1 && (
              <label className="sheet-inline-field">
                Melody from
                <select
                  className="sheet-select"
                  value={source.melodyIndex}
                  onChange={(e) => changeMelodyPart(Number(e.target.value))}
                >
                  {parts.map(p => (
                    <option key={p.index} value={p.index}>{p.name} ({p.noteCount} notes)</option>
                  ))}
                </select>
              </label>
            )}
            {source?.kind === 'recording' && (
              <label className="sheet-inline-field">
                You hummed at about
                <select className="sheet-select" value={source.bpm} onChange={(e) => changeHumTempo(Number(e.target.value))}>
                  {[60, 72, 84, 100, 120, 140].map(b => <option key={b} value={b}>{b} BPM</option>)}
                </select>
              </label>
            )}
          </div>
        </section>

        <div className="sheet-tabs" role="tablist" aria-label="Instrument">
          {INSTRUMENTS.map(i => (
            <button
              key={i.id}
              role="tab"
              id={`tab-${i.id}`}
              aria-selected={instrument === i.id}
              aria-controls="sheet-panel"
              className={`sheet-tab${instrument === i.id ? ' active' : ''}`}
              onClick={() => setInstrument(i.id)}
            >
              {i.label}
            </button>
          ))}
        </div>

        <section className="sheet-toolbar" aria-label="Arrangement options">
          <div className="sheet-transpose">
            <span className="sheet-toolbar-label">Key</span>
            <button className="btn btn-secondary btn-sm" onClick={() => setTranspose(t => Math.max(-11, t - 1))} aria-label="Transpose down a semitone">−</button>
            <span className="sheet-key-value" aria-live="polite">
              {keyName(s.key)}{transpose ? ` (${transpose > 0 ? '+' : ''}${transpose})` : ''}
            </span>
            <button className="btn btn-secondary btn-sm" onClick={() => setTranspose(t => Math.min(11, t + 1))} aria-label="Transpose up a semitone">+</button>
            {bestKey && bestKey.transpose !== transpose && (
              <button className="btn btn-ghost btn-sm sheet-suggest" onClick={() => setTranspose(bestKey.transpose)}>
                Easiest for {inst.label.toLowerCase()}: {bestKey.name}
              </button>
            )}
          </div>

          <div className="sheet-toggles">
            <label className="sheet-check">
              <input type="checkbox" checked={showNames} onChange={(e) => setShowNames(e.target.checked)} />
              Note names
            </label>
            {instrument === 'piano' && (
              <>
                <label className="sheet-check">
                  <input type="checkbox" checked={showFingers} onChange={(e) => setShowFingers(e.target.checked)} />
                  Finger numbers
                </label>
                <label className="sheet-inline-field">
                  Left hand
                  <select className="sheet-select" value={leftHandStyle} onChange={(e) => setLeftHandStyle(e.target.value)}>
                    <option value="chords">Chords</option>
                    <option value="bass">Bass notes (easier)</option>
                    <option value="none">None (melody only)</option>
                  </select>
                </label>
              </>
            )}
          </div>

          <div className="sheet-play">
            <button className={`btn ${isPlaying ? 'btn-secondary' : 'btn-primary'} btn-sm`} onClick={togglePlay}>
              {isPlaying ? (
                <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><rect x="2" y="2" width="8" height="8" rx="1" fill="currentColor" /></svg>
              ) : (
                <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M3 1.5v9l7.5-4.5z" fill="currentColor" /></svg>
              )}
              {isPlaying ? 'Stop' : 'Play'}
            </button>
            <label className="sheet-inline-field">
              Speed
              <select className="sheet-select" value={speed} onChange={(e) => { stop(); setSpeed(Number(e.target.value)); }}>
                {SPEEDS.map(v => <option key={v} value={v}>{v === 1 ? 'Full' : `${v * 100}%`}</option>)}
              </select>
            </label>
          </div>
          {status && <p className="sheet-muted sheet-status" aria-live="polite">{status}</p>}
        </section>

        <div id="sheet-panel" role="tabpanel" aria-labelledby={`tab-${instrument}`} className="sheet-panel">
          <section className="sheet-card sheet-howto">
            <h2 className="sheet-section-title">How to play it on {inst.label.toLowerCase()}</h2>
            <p className="sheet-muted">
              Key of {keyName(s.key)} — {keySignatureText(s.key.fifths)}. {s.timeSig[0]} beats in each bar. {rangeNote}
            </p>
            <ol className="sheet-steps">
              {part.tips.map((tip, i) => <li key={i}>{tip}</li>)}
            </ol>
          </section>

          {instrument === 'piano' && <PianoPanel score={s} part={part} />}
          {instrument === 'recorder' && <RecorderPanel score={s} part={part} />}
          {instrument === 'ukulele' && <UkulelePanel score={s} part={part} />}

          <section className="sheet-card sheet-notation-card">
            <h2 className="sheet-section-title">Sheet music</h2>
            <AbcNotation abc={result.abc} onRender={handleRender} label={`Sheet music for ${score.title}, arranged for ${inst.label}`} />
          </section>

          {instrument === 'ukulele' && <UkulelePanel score={s} part={part} tabOnly />}
          {instrument === 'recorder' && <RecorderPanel score={s} part={part} stripOnly />}
        </div>
      </main>
    </div>
  );
}
