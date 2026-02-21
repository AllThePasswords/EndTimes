import { useReducer } from 'react';

const initialState = {
  view: 'setup',
  config: null,
  tracks: [],
  playback: { isPlaying: false, currentBeat: 0 },
};

function songReducer(state, action) {
  switch (action.type) {
    case 'SET_CONFIG':
      return {
        ...state,
        view: 'studio',
        config: action.payload,
        tracks: [],
      };

    case 'ADD_TRACK':
      return {
        ...state,
        tracks: [...state.tracks, {
          id: `track-${Date.now()}`,
          name: `Sound ${state.tracks.length + 1}`,
          muted: false,
          solo: false,
          volume: 0.8,
          recording: null,
          pitchData: null,
          status: 'empty',
          startBeat: 0,
        }],
      };

    case 'REMOVE_TRACK':
      return {
        ...state,
        tracks: state.tracks.filter(t => t.id !== action.payload),
      };

    case 'UPDATE_TRACK':
      return {
        ...state,
        tracks: state.tracks.map(t =>
          t.id === action.payload.id
            ? { ...t, ...action.payload.updates }
            : t
        ),
      };

    case 'SET_PLAYING':
      return {
        ...state,
        playback: { ...state.playback, isPlaying: action.payload },
      };

    case 'SET_CURRENT_BEAT':
      return {
        ...state,
        playback: { ...state.playback, currentBeat: action.payload },
      };

    case 'RESET':
      return initialState;

    default:
      return state;
  }
}

export function useSongState() {
  const [state, dispatch] = useReducer(songReducer, initialState);
  return [state, dispatch];
}
