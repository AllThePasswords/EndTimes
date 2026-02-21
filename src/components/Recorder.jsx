import { useEffect } from 'react';
import { useRecorder } from '../hooks/useRecorder.js';

export default function Recorder({ onRecorded, maxDuration = 600 }) {
  const {
    isRecording,
    audioBlob,
    previewUrl,
    error,
    startRecording,
    stopRecording,
  } = useRecorder(maxDuration);

  useEffect(() => {
    if (audioBlob && onRecorded) {
      onRecorded(audioBlob);
    }
  }, [audioBlob, onRecorded]);

  if (isRecording) {
    return (
      <div className="recorder-active">
        <button
          className="record-btn-large recording"
          onClick={stopRecording}
          aria-label="Stop recording"
        >
          <span className="record-ripple" />
          <span className="record-ripple" />
          <span className="record-ripple" />
          <svg width="32" height="32" viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.5">
            <rect x="8" y="8" width="16" height="16" rx="3" fill="currentColor" />
          </svg>
        </button>
        <span className="recorder-label recording-label">Recording... tap to stop</span>
      </div>
    );
  }

  return (
    <div className="recorder-idle">
      <button
        className="record-btn-large"
        onClick={startRecording}
        aria-label="Record"
      >
        <svg width="32" height="32" viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.5">
          <rect x="11" y="3" width="10" height="16" rx="5" />
          <path d="M6 15a10 10 0 0020 0" />
          <line x1="16" y1="25" x2="16" y2="29" />
        </svg>
      </button>
      <span className="recorder-label">Tap to record</span>

      {previewUrl && (
        <audio
          src={previewUrl}
          controls
          className="recorder-preview"
          aria-label="Recording preview"
        />
      )}

      {error && (
        <span className="recorder-error">{error}</span>
      )}
    </div>
  );
}
