import { SOUND_TYPES } from '../lib/soundTypes.js';

const LOOP_MODES = [
  { value: 'once', label: '1x', title: 'Play once' },
  { value: 'song', label: 'All', title: 'Loop whole song' },
  { value: 'choruses', label: 'Ch', title: 'Loop choruses' },
];

export default function TrackControls({ track, onUpdate, onRemove }) {
  const currentSoundType = track.soundType || 'synth';

  return (
    <div className="track-sidebar">
      <input
        className="track-name"
        value={track.name}
        onChange={(e) => onUpdate({ name: e.target.value })}
        aria-label="Track name"
      />
      <div className="track-controls">
        {/* Mute — speaker icon */}
        <button
          className={`track-ctrl-btn${track.muted ? ' active' : ''}`}
          onClick={() => onUpdate({ muted: !track.muted })}
          aria-label={track.muted ? 'Unmute' : 'Mute'}
          title={track.muted ? 'Unmute' : 'Mute'}
        >
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.5">
            {track.muted ? (
              <>
                <path d="M2 5h2l3-3v10L4 9H2a1 1 0 01-1-1V6a1 1 0 011-1z" />
                <line x1="10" y1="5" x2="13" y2="9" />
                <line x1="13" y1="5" x2="10" y2="9" />
              </>
            ) : (
              <>
                <path d="M2 5h2l3-3v10L4 9H2a1 1 0 01-1-1V6a1 1 0 011-1z" />
                <path d="M10 4.5a4 4 0 010 5" />
                <path d="M12 3a6.5 6.5 0 010 8" />
              </>
            )}
          </svg>
        </button>

        {/* Solo — headphone icon */}
        <button
          className={`track-ctrl-btn${track.solo ? ' active' : ''}`}
          onClick={() => onUpdate({ solo: !track.solo })}
          aria-label={track.solo ? 'Unsolo' : 'Solo'}
          title={track.solo ? 'Unsolo' : 'Solo this track'}
        >
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.5">
            <path d="M3 7V5a4 4 0 018 0v2" />
            <rect x="1" y="7" width="3" height="4" rx="1" />
            <rect x="10" y="7" width="3" height="4" rx="1" />
          </svg>
        </button>

        {/* Delete — trash icon */}
        <button
          className="track-ctrl-btn destructive"
          onClick={onRemove}
          aria-label="Delete track"
          title="Delete track"
        >
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.5">
            <path d="M2 4h10" />
            <path d="M5 4V3a1 1 0 011-1h2a1 1 0 011 1v1" />
            <path d="M3 4l.7 8a1 1 0 001 .9h4.6a1 1 0 001-.9L11 4" />
          </svg>
        </button>
      </div>

      {/* Sound type selector — visible for recorded or ready tracks */}
      {(track.status === 'recorded' || track.status === 'ready') && (
        <div className="sound-type-selector">
          <div className="sound-type-label">Sound</div>
          <div className="sound-type-toggles" role="radiogroup" aria-label="Sound type">
            {SOUND_TYPES.map((type) => (
              <button
                key={type.value}
                className={`sound-type-btn${currentSoundType === type.value ? ' active' : ''}`}
                onClick={() => onUpdate({ soundType: type.value })}
                role="radio"
                aria-checked={currentSoundType === type.value}
                title={type.title}
              >
                {type.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Loop mode toggles */}
      {track.status === 'ready' && (
        <div className="loop-toggles" role="radiogroup" aria-label="Loop mode">
          {LOOP_MODES.map((mode) => (
            <button
              key={mode.value}
              className={`loop-btn${track.loopMode === mode.value ? ' active' : ''}`}
              onClick={() => onUpdate({ loopMode: mode.value })}
              role="radio"
              aria-checked={track.loopMode === mode.value}
              title={mode.title}
            >
              {mode.label}
            </button>
          ))}
        </div>
      )}

      <input
        type="range"
        className="track-volume"
        min={0}
        max={1}
        step={0.05}
        value={track.volume}
        onChange={(e) => onUpdate({ volume: Number(e.target.value) })}
        aria-label="Volume"
      />
    </div>
  );
}
