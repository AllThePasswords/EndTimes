export function synthesizeFromPitches(pitchEvents, options = {}) {
  const {
    waveform = 'sine',
    attackTime = 0.02,
    releaseTime = 0.05,
    sampleRate = 44100,
  } = options;

  if (pitchEvents.length === 0) {
    return Promise.resolve(null);
  }

  const lastEvent = pitchEvents[pitchEvents.length - 1];
  const totalDuration = lastEvent.time + lastEvent.duration + releaseTime + 0.1;

  const offlineCtx = new OfflineAudioContext(1, Math.ceil(totalDuration * sampleRate), sampleRate);

  for (const event of pitchEvents) {
    const oscillator = offlineCtx.createOscillator();
    const gain = offlineCtx.createGain();

    oscillator.type = waveform;
    oscillator.frequency.setValueAtTime(event.frequency, event.time);

    // ADSR envelope
    gain.gain.setValueAtTime(0, event.time);
    gain.gain.linearRampToValueAtTime(0.6, event.time + attackTime);
    gain.gain.setValueAtTime(0.6, event.time + event.duration);
    gain.gain.linearRampToValueAtTime(0, event.time + event.duration + releaseTime);

    oscillator.connect(gain);
    gain.connect(offlineCtx.destination);

    oscillator.start(event.time);
    oscillator.stop(event.time + event.duration + releaseTime);
  }

  return offlineCtx.startRendering();
}
