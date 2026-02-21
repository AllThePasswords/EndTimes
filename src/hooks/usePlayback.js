import { useRef, useCallback, useEffect } from 'react';
import { resumeAudioContext } from '../lib/audioContext.js';
import { beatsToSeconds, totalBeatsFromConfig, computeSections, BPM } from '../lib/constants.js';

export function usePlayback(state, dispatch, audioBuffersRef) {
  const sourcesRef = useRef([]);
  const startTimeRef = useRef(0);
  const startBeatRef = useRef(0);
  const rafRef = useRef(null);

  const stopAll = useCallback(() => {
    sourcesRef.current.forEach(s => {
      try { s.stop(); } catch { /* already stopped */ }
    });
    sourcesRef.current = [];
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const play = useCallback(async () => {
    if (!state.config) return;

    const ctx = await resumeAudioContext();
    stopAll();

    const totalBeats = totalBeatsFromConfig(state.config);
    const totalSeconds = beatsToSeconds(totalBeats);
    const hasSolo = state.tracks.some(t => t.solo);
    const sections = computeSections(state.config.lengthMinutes, state.config.chorusCount);
    const chorusSections = sections.filter(s => s.type === 'chorus');

    for (const track of state.tracks) {
      if (track.status !== 'ready') continue;
      if (track.muted) continue;
      if (hasSolo && !track.solo) continue;

      const buffer = audioBuffersRef.current.get(track.id);
      if (!buffer) continue;

      const loopMode = track.loopMode || 'once';

      if (loopMode === 'once') {
        // Play once at startBeat
        const source = ctx.createBufferSource();
        const gain = ctx.createGain();
        source.buffer = buffer;
        gain.gain.value = track.volume;
        source.connect(gain);
        gain.connect(ctx.destination);
        const offsetSeconds = beatsToSeconds(track.startBeat);
        source.start(ctx.currentTime + offsetSeconds);
        sourcesRef.current.push(source);

      } else if (loopMode === 'song') {
        // Repeat the buffer across the entire song duration
        const bufferDuration = buffer.duration;
        if (bufferDuration <= 0) continue;
        let time = 0;
        while (time < totalSeconds) {
          const source = ctx.createBufferSource();
          const gain = ctx.createGain();
          source.buffer = buffer;
          gain.gain.value = track.volume;
          source.connect(gain);
          gain.connect(ctx.destination);
          // If this repetition extends past the end, let it play (will be stopped by stopAll)
          source.start(ctx.currentTime + time);
          sourcesRef.current.push(source);
          time += bufferDuration;
        }

      } else if (loopMode === 'choruses') {
        // Play the buffer during each chorus section, looping if needed
        for (const chorus of chorusSections) {
          const chorusStartSec = beatsToSeconds(chorus.startBeat);
          const chorusEndSec = beatsToSeconds(chorus.endBeat);
          const chorusDuration = chorusEndSec - chorusStartSec;
          const bufferDuration = buffer.duration;
          if (bufferDuration <= 0) continue;

          let offset = 0;
          while (offset < chorusDuration) {
            const source = ctx.createBufferSource();
            const gain = ctx.createGain();
            source.buffer = buffer;
            gain.gain.value = track.volume;
            source.connect(gain);
            gain.connect(ctx.destination);
            source.start(ctx.currentTime + chorusStartSec + offset);
            sourcesRef.current.push(source);
            offset += bufferDuration;
          }
        }
      }
    }

    startTimeRef.current = ctx.currentTime;
    startBeatRef.current = state.playback.currentBeat;
    dispatch({ type: 'SET_PLAYING', payload: true });

    const tick = () => {
      const elapsed = ctx.currentTime - startTimeRef.current;
      const currentBeat = startBeatRef.current + elapsed * (BPM / 60);

      if (currentBeat >= totalBeats) {
        stopAll();
        dispatch({ type: 'SET_PLAYING', payload: false });
        dispatch({ type: 'SET_CURRENT_BEAT', payload: 0 });
        return;
      }

      dispatch({ type: 'SET_CURRENT_BEAT', payload: currentBeat });
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
  }, [state.config, state.tracks, state.playback.currentBeat, audioBuffersRef, dispatch, stopAll]);

  const stop = useCallback(() => {
    stopAll();
    dispatch({ type: 'SET_PLAYING', payload: false });
    dispatch({ type: 'SET_CURRENT_BEAT', payload: 0 });
  }, [dispatch, stopAll]);

  // Cleanup on unmount
  useEffect(() => {
    return () => stopAll();
  }, [stopAll]);

  return { play, stop };
}
