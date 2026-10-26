import { lazy, Suspense, useRef } from 'react';
import { useAuth } from '../hooks/useAuth.js';
import { useSongState } from '../hooks/useSongState.js';
import AuthPage from './AuthPage.jsx';
import HomePage from './HomePage.jsx';
import SongSetup from './SongSetup.jsx';
import Studio from './Studio.jsx';

// Notation libraries are large, so the sheet music page loads on demand
const SheetMusicPage = lazy(() => import('./sheet/SheetMusicPage.jsx'));

export default function App() {
  const { user, loading: authLoading, signOut } = useAuth();
  const [state, dispatch] = useSongState();
  const audioBuffersRef = useRef(new Map());

  if (authLoading) {
    return (
      <div className="app">
        <main className="setup" id="main">
          <div className="setup-card" style={{ textAlign: 'center' }}>
            <h1 className="setup-title">EndTimes</h1>
            <div className="processing-status">
              <div className="processing-cursor" />
              <span className="processing-text">
                Loading<span className="dot">.</span><span className="dot">.</span><span className="dot">.</span>
              </span>
            </div>
          </div>
        </main>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="app">
        <a href="#main" className="skip-link">Skip to content</a>
        <AuthPage />
      </div>
    );
  }

  return (
    <div className="app">
      <a href="#main" className="skip-link">Skip to content</a>
      {state.view === 'home' && (
        <HomePage songs={state.songs} dispatch={dispatch} signOut={signOut} />
      )}
      {state.view === 'setup' && (
        <SongSetup dispatch={dispatch} />
      )}
      {state.view === 'studio' && (
        <Studio
          state={state}
          dispatch={dispatch}
          audioBuffersRef={audioBuffersRef}
        />
      )}
      {state.view === 'sheet' && (
        <Suspense
          fallback={(
            <main className="setup" id="main">
              <div className="processing-status">
                <div className="processing-cursor" />
                <span className="processing-text">
                  Loading sheet music<span className="dot">.</span><span className="dot">.</span><span className="dot">.</span>
                </span>
              </div>
            </main>
          )}
        >
          <SheetMusicPage
            songs={state.songs}
            onBack={() => dispatch({ type: 'GO_HOME' })}
          />
        </Suspense>
      )}
    </div>
  );
}
