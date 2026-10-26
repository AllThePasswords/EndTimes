import { useState } from 'react';
import Recorder from '../Recorder.jsx';
import { demoList } from '../../lib/sheet/demos.js';

export default function SheetSourcePicker({ songs, busy, error, onFile, onRecording, onTrack, onDemo, onCancel }) {
  const [dragging, setDragging] = useState(false);

  const savedTracks = (songs || []).flatMap(song => (song.tracks || [])
    .filter(t => t.pitchData?.length)
    .map(t => ({ song, track: t })));

  const handleDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) onFile(file);
  };

  return (
    <div className="sheet-picker">
      <div className="sheet-picker-intro">
        <h2 className="sheet-section-title">Choose a song</h2>
        <p className="sheet-muted">
          Bring a MIDI or MusicXML file (for example, exported from MuseScore), hum a tune, or try a demo.
          EndTimes turns it into sheet music and step-by-step instructions for piano, recorder and ukulele.
        </p>
      </div>

      {error && <p className="sheet-error" role="alert">{error}</p>}
      {busy && (
        <div className="processing-status" aria-live="polite">
          <div className="processing-cursor" />
          <span className="processing-text">{busy}<span className="dot">.</span><span className="dot">.</span><span className="dot">.</span></span>
        </div>
      )}

      <div className="sheet-picker-grid">
        <label
          className={`sheet-dropzone${dragging ? ' dragging' : ''}`}
          onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
        >
          <input
            type="file"
            accept=".mid,.midi,.kar,.musicxml,.xml,.mxl"
            className="visually-hidden"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) onFile(f); e.target.value = ''; }}
          />
          <svg width="28" height="28" viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
            <path d="M14 18V5M8 10l6-6 6 6" />
            <path d="M5 18v4a2 2 0 002 2h14a2 2 0 002-2v-4" />
          </svg>
          <span className="sheet-dropzone-title">Upload a file</span>
          <span className="sheet-muted">.mid, .musicxml or .mxl — click or drag it here</span>
        </label>

        <div className="sheet-card sheet-hum">
          <span className="sheet-card-title">Hum or sing a melody</span>
          <span className="sheet-muted">One note at a time works best. Up to 2 minutes.</span>
          <Recorder onRecorded={onRecording} maxDuration={120} />
        </div>
      </div>

      {savedTracks.length > 0 && (
        <div className="sheet-picker-block">
          <h3 className="sheet-subtitle">From your EndTimes songs</h3>
          <div className="sheet-chip-row">
            {savedTracks.map(({ song, track }) => (
              <button key={`${song.id}-${track.id}`} className="btn btn-secondary btn-sm" onClick={() => onTrack(song, track)}>
                {song.name} · {track.name}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="sheet-picker-block">
        <h3 className="sheet-subtitle">Try a public-domain tune</h3>
        <div className="sheet-chip-row">
          {demoList.map(d => (
            <button key={d.id} className="btn btn-secondary btn-sm" onClick={() => onDemo(d.id)}>
              {d.title} <span className="sheet-muted">· {d.credit}</span>
            </button>
          ))}
        </div>
      </div>

      <p className="sheet-fineprint">
        Files stay on your device — nothing is uploaded. Please use music you have the right to arrange.
      </p>

      {onCancel && (
        <button className="btn btn-ghost btn-sm" onClick={onCancel}>Back to current song</button>
      )}
    </div>
  );
}
