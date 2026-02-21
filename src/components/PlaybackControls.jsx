import { formatTime, beatsToSeconds, totalBeatsFromConfig } from '../lib/constants.js';

export default function PlaybackControls({ state, onPlay, onStop }) {
  const { isPlaying, currentBeat } = state.playback;
  const totalBeats = state.config ? totalBeatsFromConfig(state.config) : 0;
  const currentSeconds = beatsToSeconds(currentBeat);
  const totalSeconds = beatsToSeconds(totalBeats);

  return (
    <div className="playback-controls">
      {isPlaying ? (
        <button
          className="playback-btn playing"
          onClick={onStop}
          aria-label="Stop"
        >
          <svg viewBox="0 0 20 20" fill="currentColor">
            <rect x="4" y="4" width="12" height="12" rx="1" />
          </svg>
        </button>
      ) : (
        <button
          className="playback-btn"
          onClick={onPlay}
          aria-label="Play"
        >
          <svg viewBox="0 0 20 20" fill="currentColor">
            <path d="M6 4l10 6-10 6V4z" />
          </svg>
        </button>
      )}
      <span className="playback-time">
        {formatTime(currentSeconds)} / {formatTime(totalSeconds)}
      </span>
    </div>
  );
}
