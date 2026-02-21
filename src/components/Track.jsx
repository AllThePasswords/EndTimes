import { useCallback } from 'react';
import TrackControls from './TrackControls.jsx';
import Recorder from './Recorder.jsx';
import { detectPitches } from '../lib/pitchDetect.js';
import { synthesizeFromPitches } from '../lib/synthesize.js';
import { getAudioContext } from '../lib/audioContext.js';
import { getSoundType } from '../lib/soundTypes.js';
import { BPM } from '../lib/constants.js';

async function tryElevenLabs(pitchData, durationSeconds, soundType) {
  const preset = getSoundType(soundType);

  // Build a descriptive prompt from the pitch data
  const avgFreq = pitchData.reduce((sum, e) => sum + e.frequency, 0) / pitchData.length;
  const noteCount = pitchData.length;
  let character = 'mid-range';
  if (avgFreq < 200) character = 'deep bass';
  else if (avgFreq < 350) character = 'warm low';
  else if (avgFreq > 600) character = 'bright high';
  else if (avgFreq > 450) character = 'airy';

  const prompt = `${preset.promptModifier}, ${character} tone, ${noteCount} notes, melodic, ambient music`;

  const res = await fetch('/api/convert', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      prompt,
      durationSeconds: Math.min(Math.ceil(durationSeconds), 22),
      loop: false,
    }),
  });

  if (!res.ok) return null;

  const arrayBuf = await res.arrayBuffer();
  const audioCtx = getAudioContext();
  if (!audioCtx) return null;

  return await audioCtx.decodeAudioData(arrayBuf);
}

export default function Track({ track, dispatch, timelineWidth, pxPerBeat, audioBuffersRef, config }) {
  const update = useCallback((updates) => {
    dispatch({ type: 'UPDATE_TRACK', payload: { id: track.id, updates } });
  }, [dispatch, track.id]);

  const handleRecorded = useCallback((blob) => {
    update({ recording: blob, status: 'recorded' });
  }, [update]);

  const currentSoundType = track.soundType || 'synth';

  const handleConvert = useCallback(async () => {
    if (!track.recording) return;
    update({ status: 'converting' });

    try {
      const pitchData = await detectPitches(track.recording);
      if (pitchData.length === 0) {
        update({ status: 'recorded' });
        return;
      }

      // Calculate total duration of the recording
      const lastEvent = pitchData[pitchData.length - 1];
      const totalDuration = lastEvent.time + lastEvent.duration;

      const sType = track.soundType || 'synth';

      // Try ElevenLabs first, fall back to local synthesis
      let synthBuffer = null;
      try {
        synthBuffer = await tryElevenLabs(pitchData, totalDuration, sType);
      } catch {
        // ElevenLabs unavailable, use local synthesis
      }

      if (!synthBuffer) {
        const preset = getSoundType(sType);
        synthBuffer = await synthesizeFromPitches(pitchData, { waveform: preset.waveform });
      }

      if (synthBuffer) {
        audioBuffersRef.current.set(track.id, synthBuffer);
      }
      update({ pitchData, status: 'ready', convertedSoundType: sType });
    } catch (err) {
      console.error('Conversion failed:', err);
      update({ status: 'recorded' });
    }
  }, [track.recording, track.id, track.soundType, update, audioBuffersRef]);

  const handleRemove = useCallback(() => {
    audioBuffersRef.current.delete(track.id);
    dispatch({ type: 'REMOVE_TRACK', payload: track.id });
  }, [dispatch, track.id, audioBuffersRef]);

  const handleRerecord = useCallback(() => {
    audioBuffersRef.current.delete(track.id);
    update({ recording: null, pitchData: null, status: 'empty', loopMode: 'once', convertedSoundType: null });
  }, [track.id, update, audioBuffersRef]);

  const needsReconvert = track.status === 'ready' && currentSoundType !== track.convertedSoundType;

  return (
    <div className="track-row">
      <TrackControls
        track={track}
        onUpdate={update}
        onRemove={handleRemove}
      />

      {track.status === 'empty' && (
        <div className="track-empty">
          <Recorder
            onRecorded={handleRecorded}
            maxDuration={config.lengthMinutes * 60}
          />
        </div>
      )}

      {track.status === 'recorded' && (
        <div className="track-recorded">
          <Recorder
            onRecorded={handleRecorded}
            maxDuration={config.lengthMinutes * 60}
          />
          <div className="track-recorded-actions">
            <button
              className="btn btn-primary"
              onClick={handleConvert}
            >
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
                <path d="M2 8h4l2-5 2 10 2-5h4" />
              </svg>
              Convert to {getSoundType(currentSoundType).label.toLowerCase()}
            </button>
          </div>
        </div>
      )}

      {track.status === 'converting' && (
        <div className="track-converting">
          <div className="converting-animation">
            <div className="processing-cursor" />
            <span className="processing-text">
              Converting your sound<span className="dot">.</span><span className="dot">.</span><span className="dot">.</span>
            </span>
          </div>
          <div className="processing-line" />
        </div>
      )}

      {track.status === 'ready' && (
        <div className="track-ready">
          <div
            className="track-lane"
            style={{ width: timelineWidth, '--px-per-beat': `${pxPerBeat}px` }}
          >
            {track.pitchData && track.pitchData.map((event, i) => {
              const left = event.time * (BPM / 60) * pxPerBeat;
              const width = Math.max(event.duration * (BPM / 60) * pxPerBeat, 4);
              const minFreq = 100;
              const maxFreq = 800;
              const normalizedFreq = Math.min(1, Math.max(0, (event.frequency - minFreq) / (maxFreq - minFreq)));
              const top = (1 - normalizedFreq) * 60 + 10;
              return (
                <div
                  key={i}
                  className="sound-block"
                  style={{ left, width, top }}
                  aria-hidden="true"
                />
              );
            })}
          </div>
          {needsReconvert && (
            <button
              className="btn btn-primary btn-sm track-reconvert-btn"
              onClick={handleConvert}
            >
              Re-convert as {getSoundType(currentSoundType).label.toLowerCase()}
            </button>
          )}
          <button
            className="track-rerecord-btn"
            onClick={handleRerecord}
            title="Re-record this track"
            aria-label="Re-record"
          >
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.5">
              <rect x="4" y="1" width="6" height="9" rx="3" />
              <path d="M2 8a5 5 0 0010 0" />
              <line x1="7" y1="13" x2="7" y2="11" />
            </svg>
          </button>
        </div>
      )}
    </div>
  );
}
