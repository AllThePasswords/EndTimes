import { getAudioContext } from './audioContext.js';

const WINDOW_SIZE = 2048;
const HOP_SIZE = 512;
const CONFIDENCE_THRESHOLD = 0.8;
const MIN_FREQUENCY = 60;
const MAX_FREQUENCY = 1200;

function autocorrelate(buffer, sampleRate) {
  const size = buffer.length;
  const minLag = Math.floor(sampleRate / MAX_FREQUENCY);
  const maxLag = Math.floor(sampleRate / MIN_FREQUENCY);

  let bestCorrelation = 0;
  let bestLag = -1;

  // RMS check — is there enough signal?
  let rms = 0;
  for (let i = 0; i < size; i++) {
    rms += buffer[i] * buffer[i];
  }
  rms = Math.sqrt(rms / size);
  if (rms < 0.01) return { frequency: 0, confidence: 0 };

  for (let lag = minLag; lag <= maxLag; lag++) {
    let correlation = 0;
    let norm1 = 0;
    let norm2 = 0;
    for (let i = 0; i < size - lag; i++) {
      correlation += buffer[i] * buffer[i + lag];
      norm1 += buffer[i] * buffer[i];
      norm2 += buffer[i + lag] * buffer[i + lag];
    }
    const normFactor = Math.sqrt(norm1 * norm2);
    if (normFactor > 0) {
      correlation /= normFactor;
    }
    if (correlation > bestCorrelation) {
      bestCorrelation = correlation;
      bestLag = lag;
    }
  }

  if (bestLag === -1 || bestCorrelation < CONFIDENCE_THRESHOLD) {
    return { frequency: 0, confidence: bestCorrelation };
  }

  return {
    frequency: sampleRate / bestLag,
    confidence: bestCorrelation,
  };
}

function hanningWindow(buffer) {
  const windowed = new Float32Array(buffer.length);
  for (let i = 0; i < buffer.length; i++) {
    windowed[i] = buffer[i] * 0.5 * (1 - Math.cos((2 * Math.PI * i) / (buffer.length - 1)));
  }
  return windowed;
}

export async function detectPitches(audioBlob) {
  const ctx = getAudioContext();
  const arrayBuffer = await audioBlob.arrayBuffer();
  const audioBuffer = await ctx.decodeAudioData(arrayBuffer);
  const samples = audioBuffer.getChannelData(0);
  const sampleRate = audioBuffer.sampleRate;

  const rawPitches = [];

  for (let offset = 0; offset + WINDOW_SIZE <= samples.length; offset += HOP_SIZE) {
    const window = samples.slice(offset, offset + WINDOW_SIZE);
    const windowed = hanningWindow(window);
    const { frequency, confidence } = autocorrelate(windowed, sampleRate);

    if (frequency > 0 && confidence >= CONFIDENCE_THRESHOLD) {
      rawPitches.push({
        time: offset / sampleRate,
        frequency,
        confidence,
      });
    }
  }

  // Merge consecutive detections with similar frequencies into events
  const events = [];
  let current = null;

  for (const pitch of rawPitches) {
    if (current && Math.abs(pitch.frequency - current.frequency) / current.frequency < 0.05) {
      // Same note — extend
      current.endTime = pitch.time + (WINDOW_SIZE / sampleRate);
      current.frequency = (current.frequency + pitch.frequency) / 2;
    } else {
      // New note
      if (current) {
        current.duration = current.endTime - current.time;
        events.push(current);
      }
      current = {
        time: pitch.time,
        endTime: pitch.time + (WINDOW_SIZE / sampleRate),
        frequency: pitch.frequency,
        confidence: pitch.confidence,
        duration: 0,
      };
    }
  }
  if (current) {
    current.duration = current.endTime - current.time;
    events.push(current);
  }

  // Filter out very short events (< 50ms)
  return events.filter(e => e.duration >= 0.05);
}
