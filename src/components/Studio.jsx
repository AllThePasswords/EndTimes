import PlaybackControls from './PlaybackControls.jsx';
import Timeline from './Timeline.jsx';
import { usePlayback } from '../hooks/usePlayback.js';

export default function Studio({ state, dispatch, audioBuffersRef }) {
  const { play, stop } = usePlayback(state, dispatch, audioBuffersRef);
  const songName = state.songs?.find(s => s.id === state.currentSongId)?.name || 'Untitled';

  return (
    <div className="studio" id="main">
      <header className="studio-header">
        <button
          className="btn btn-ghost btn-sm"
          onClick={() => dispatch({ type: 'GO_HOME' })}
          aria-label="Back to songs"
        >
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M9 2L4 7l5 5" />
          </svg>
        </button>
        <h1 className="studio-title">{songName}</h1>
        <PlaybackControls
          state={state}
          onPlay={play}
          onStop={stop}
        />
      </header>
      <Timeline
        state={state}
        dispatch={dispatch}
        audioBuffersRef={audioBuffersRef}
      />
    </div>
  );
}
