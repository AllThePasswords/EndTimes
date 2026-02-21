import { useState } from 'react';
import { computeSections, BPM } from '../lib/constants.js';

export default function SongSetup({ dispatch }) {
  const [name, setName] = useState('');
  const [lengthMinutes, setLengthMinutes] = useState(3);
  const [chorusCount, setChorusCount] = useState(2);

  const sections = computeSections(lengthMinutes, chorusCount);

  const handleStart = () => {
    dispatch({
      type: 'SET_CONFIG',
      payload: { name: name.trim() || 'Untitled', lengthMinutes, chorusCount, bpm: BPM },
    });
  };

  return (
    <main className="setup" id="main">
      <div className="setup-card">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 'var(--space-6)' }}>
          <h1 className="setup-title" style={{ marginBottom: 0 }}>New Song</h1>
          <button
            className="btn btn-ghost btn-sm"
            onClick={() => dispatch({ type: 'GO_HOME' })}
          >
            Back
          </button>
        </div>

        <div className="input-group">
          <label className="input-label" htmlFor="song-name">Song name</label>
          <input
            id="song-name"
            className="input"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Untitled"
            autoComplete="off"
          />
        </div>

        <div className="setup-field">
          <label className="setup-label" htmlFor="song-length">
            Song length
          </label>
          <input
            id="song-length"
            type="range"
            className="setup-slider"
            min={1}
            max={10}
            step={1}
            value={lengthMinutes}
            onChange={(e) => setLengthMinutes(Number(e.target.value))}
            aria-valuetext={`${lengthMinutes} minute${lengthMinutes !== 1 ? 's' : ''}`}
          />
          <div className="setup-slider-value">
            {lengthMinutes} min
          </div>
        </div>

        <div className="setup-field">
          <label className="setup-label">Choruses</label>
          <div className="chorus-buttons" role="radiogroup" aria-label="Number of choruses">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                className={`chorus-btn${chorusCount === n ? ' active' : ''}`}
                onClick={() => setChorusCount(n)}
                role="radio"
                aria-checked={chorusCount === n}
                aria-label={`${n} chorus${n !== 1 ? 'es' : ''}`}
              >
                {n}
              </button>
            ))}
          </div>
        </div>

        <div className="structure-preview" aria-label="Song structure preview">
          {sections.map((s, i) => (
            <span
              key={i}
              className={`structure-tag${s.type === 'chorus' ? ' chorus' : ''}`}
            >
              {s.label}
            </span>
          ))}
        </div>

        <button
          className="btn btn-primary setup-start"
          onClick={handleStart}
        >
          Start Making
        </button>
      </div>
    </main>
  );
}
