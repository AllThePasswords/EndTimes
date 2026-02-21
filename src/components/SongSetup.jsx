import { useState } from 'react';
import { computeSections, BPM } from '../lib/constants.js';

export default function SongSetup({ dispatch }) {
  const [lengthMinutes, setLengthMinutes] = useState(3);
  const [chorusCount, setChorusCount] = useState(2);

  const sections = computeSections(lengthMinutes, chorusCount);

  const handleStart = () => {
    dispatch({
      type: 'SET_CONFIG',
      payload: { lengthMinutes, chorusCount, bpm: BPM },
    });
  };

  return (
    <main className="setup" id="main">
      <div className="setup-card">
        <h1 className="setup-title">EndTimes</h1>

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
