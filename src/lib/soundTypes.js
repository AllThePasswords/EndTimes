export const SOUND_TYPES = [
  {
    value: 'synth',
    label: 'Synth',
    promptModifier: 'Clean electronic synthesizer',
    waveform: 'sine',
    title: 'Electronic synthesizer',
  },
  {
    value: 'beat',
    label: 'Beat',
    promptModifier: 'Percussion and drum beat',
    waveform: 'square',
    title: 'Drums and percussion',
  },
  {
    value: 'bass',
    label: 'Bass',
    promptModifier: 'Deep bass synthesizer',
    waveform: 'sawtooth',
    title: 'Bass sounds',
  },
  {
    value: 'keys',
    label: 'Keys',
    promptModifier: 'Piano keyboard',
    waveform: 'triangle',
    title: 'Piano tone',
  },
  {
    value: 'pad',
    label: 'Pad',
    promptModifier: 'Ambient atmospheric synth pad',
    waveform: 'sine',
    title: 'Atmospheric pad',
  },
];

export function getSoundType(value) {
  return SOUND_TYPES.find(t => t.value === value) || SOUND_TYPES[0];
}
