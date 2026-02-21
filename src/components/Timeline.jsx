import { useMemo, useRef, useState, useEffect } from 'react';
import { computeSections, totalBeatsFromConfig } from '../lib/constants.js';
import SectionMarkers from './SectionMarkers.jsx';
import Playhead from './Playhead.jsx';
import Track from './Track.jsx';

export default function Timeline({ state, dispatch, audioBuffersRef }) {
  const { config, tracks, playback } = state;
  const containerRef = useRef(null);
  const [containerWidth, setContainerWidth] = useState(0);

  // Measure the container to compute pxPerBeat
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const measure = () => setContainerWidth(el.clientWidth);
    measure();

    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const sections = useMemo(
    () => computeSections(config.lengthMinutes, config.chorusCount),
    [config.lengthMinutes, config.chorusCount]
  );

  const totalBeats = totalBeatsFromConfig(config);
  const sidebarWidth = window.innerWidth <= 640 ? 120 : 200;
  const laneWidth = Math.max(containerWidth - sidebarWidth, 300);
  const pxPerBeat = laneWidth / totalBeats;
  const timelineWidth = totalBeats * pxPerBeat;

  return (
    <div className="timeline-area">
      <div className="timeline-container" ref={containerRef}>
        <div className="timeline">
          <SectionMarkers sections={sections} pxPerBeat={pxPerBeat} />
          <Playhead currentBeat={playback.currentBeat} pxPerBeat={pxPerBeat} sidebarWidth={sidebarWidth} />
          <div className="track-list">
            {tracks.map((track) => (
              <Track
                key={track.id}
                track={track}
                dispatch={dispatch}
                timelineWidth={timelineWidth}
                pxPerBeat={pxPerBeat}
                audioBuffersRef={audioBuffersRef}
                config={config}
              />
            ))}
          </div>
        </div>
      </div>

      {tracks.length === 0 && (
        <div className="empty-state">
          <p>Add your first sound to get started</p>
        </div>
      )}

      <div className="add-track">
        <button
          className="btn btn-primary add-track-btn"
          onClick={() => dispatch({ type: 'ADD_TRACK' })}
        >
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2">
            <line x1="8" y1="2" x2="8" y2="14" />
            <line x1="2" y1="8" x2="14" y2="8" />
          </svg>
          Add Sound
        </button>
      </div>
    </div>
  );
}
