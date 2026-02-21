import PlaybackControls from './PlaybackControls.jsx';
import Timeline from './Timeline.jsx';
import { usePlayback } from '../hooks/usePlayback.js';

export default function Studio({ state, dispatch, audioBuffersRef }) {
  const { play, stop } = usePlayback(state, dispatch, audioBuffersRef);

  return (
    <div className="studio" id="main">
      <header className="studio-header">
        <h1 className="studio-title">EndTimes</h1>
        <PlaybackControls
          state={state}
          onPlay={play}
          onStop={stop}
        />
        <button
          className="btn btn-ghost btn-sm"
          onClick={() => dispatch({ type: 'RESET' })}
          aria-label="Back to setup"
        >
          New
        </button>
      </header>
      <Timeline
        state={state}
        dispatch={dispatch}
        audioBuffersRef={audioBuffersRef}
      />
    </div>
  );
}
