import { useRef } from 'react';
import { useSongState } from '../hooks/useSongState.js';
import SongSetup from './SongSetup.jsx';
import Studio from './Studio.jsx';

export default function App() {
  const [state, dispatch] = useSongState();
  const audioBuffersRef = useRef(new Map());

  return (
    <div className="app">
      <a href="#main" className="skip-link">Skip to content</a>
      {state.view === 'setup' ? (
        <SongSetup dispatch={dispatch} />
      ) : (
        <Studio
          state={state}
          dispatch={dispatch}
          audioBuffersRef={audioBuffersRef}
        />
      )}
    </div>
  );
}
