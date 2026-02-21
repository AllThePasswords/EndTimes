export const BPM = 120;
export const BEATS_PER_MEASURE = 4;
export const PX_PER_BEAT = 40;
export const PX_PER_MEASURE = PX_PER_BEAT * BEATS_PER_MEASURE;

export function computeSections(lengthMinutes, chorusCount) {
  const totalBeats = lengthMinutes * 60 * (BPM / 60);
  const sectionCount = chorusCount * 2 + 1;
  const beatsPerSection = Math.floor(totalBeats / sectionCount);
  const sections = [];

  let beat = 0;
  for (let i = 0; i < sectionCount; i++) {
    const isChorus = i % 2 === 1;
    const isLast = i === sectionCount - 1;
    const endBeat = isLast ? totalBeats : beat + beatsPerSection;
    sections.push({
      type: isChorus ? 'chorus' : 'verse',
      label: isChorus
        ? `Chorus ${Math.ceil(i / 2)}`
        : `Verse ${Math.ceil((i + 1) / 2)}`,
      startBeat: beat,
      endBeat: endBeat,
    });
    beat = endBeat;
  }
  return sections;
}

export function totalBeatsFromConfig(config) {
  return config.lengthMinutes * 60 * (BPM / 60);
}

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export function beatsToSeconds(beats) {
  return beats / (BPM / 60);
}

export function secondsToBeats(seconds) {
  return seconds * (BPM / 60);
}
