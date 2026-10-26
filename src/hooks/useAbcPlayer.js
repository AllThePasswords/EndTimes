import { useCallback, useEffect, useRef, useState } from 'react';
import abcjs from 'abcjs';
import { resumeAudioContext } from '../lib/audioContext.js';
import { midiToFreq } from '../lib/sheet/theory.js';

const HIGHLIGHT = 'abc-playing';

// Plays a rendered abcjs tune with real instrument samples, highlighting each
// note as it sounds. Falls back to a simple built-in tone if samples can't load.
export function useAbcPlayer() {
  const [isPlaying, setIsPlaying] = useState(false);
  const [status, setStatus] = useState(null);
  const synthRef = useRef(null);
  const timerRef = useRef(null);
  const highlightedRef = useRef([]);
  const runRef = useRef(0);

  const clearHighlight = useCallback(() => {
    for (const el of highlightedRef.current) el.classList.remove(HIGHLIGHT);
    highlightedRef.current = [];
  }, []);

  const stop = useCallback(() => {
    runRef.current++;
    timerRef.current?.stop();
    timerRef.current = null;
    try {
      synthRef.current?.stop();
    } catch {
      // Already stopped
    }
    synthRef.current = null;
    clearHighlight();
    setIsPlaying(false);
    setStatus(null);
  }, [clearHighlight]);

  useEffect(() => stop, [stop]);

  const play = useCallback(async (visualObj, { program = 0, midiTranspose = 0, chordsOff = false, qpm = 100 } = {}) => {
    stop();
    if (!visualObj) return;
    const run = runRef.current;
    setIsPlaying(true);
    setStatus('Loading sounds…');

    const ctx = await resumeAudioContext();
    const msPerMeasure = visualObj.millisecondsPerMeasure(qpm);

    let synth = null;
    if (abcjs.synth.supportsAudio()) {
      try {
        synth = new abcjs.synth.CreateSynth();
        const res = await synth.init({
          audioContext: ctx,
          visualObj,
          millisecondsPerMeasure: msPerMeasure,
          options: { program, midiTranspose, chordsOff, qpm, chordprog: program, bassprog: program },
        });
        if (res?.loadingResponse?.error?.length) throw new Error('Some sounds failed to load');
        await synth.prime();
      } catch {
        synth = null;
      }
    }
    if (run !== runRef.current) return;

    // Without samples, play each note as a soft tone
    const beep = ev => {
      if (synth || !ev.midiPitches) return;
      for (const p of ev.midiPitches) {
        // abcjs gives note length in measures
        const len = (p.duration * msPerMeasure) / 1000;
        if (!Number.isFinite(len) || len <= 0) continue;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.value = midiToFreq(p.pitch + midiTranspose);
        gain.gain.setValueAtTime(0, ctx.currentTime);
        gain.gain.linearRampToValueAtTime(0.2, ctx.currentTime + 0.02);
        gain.gain.setValueAtTime(0.2, ctx.currentTime + Math.max(0.03, len - 0.05));
        gain.gain.linearRampToValueAtTime(0, ctx.currentTime + len);
        osc.connect(gain).connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + len + 0.05);
      }
    };

    const timer = new abcjs.TimingCallbacks(visualObj, {
      qpm,
      eventCallback: ev => {
        if (run !== runRef.current) return undefined;
        clearHighlight();
        if (!ev) {
          stop();
          return undefined;
        }
        for (const group of ev.elements || []) {
          for (const el of group) {
            el.classList.add(HIGHLIGHT);
            highlightedRef.current.push(el);
          }
        }
        beep(ev);
        return undefined;
      },
    });

    synthRef.current = synth;
    timerRef.current = timer;
    setStatus(synth ? null : 'Playing with a simple tone (instrument sounds could not load)');
    synth?.start();
    timer.start();
  }, [stop, clearHighlight]);

  return { play, stop, isPlaying, status };
}
