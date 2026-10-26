import { useReducer } from 'react';

const STORAGE_KEY = 'endtimes-songs';

function loadSongs() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveSongs(songs) {
  try {
    // Strip non-serializable data (recordings, pitchData kept as metadata only)
    const serializable = songs.map(song => ({
      ...song,
      tracks: song.tracks.map(t => ({
        ...t,
        recording: null, // Blobs can't be serialized
      })),
    }));
    localStorage.setItem(STORAGE_KEY, JSON.stringify(serializable));
  } catch {
    // Storage full or unavailable
  }
}

const initialState = {
  view: 'home',       // 'home' | 'setup' | 'studio' | 'sheet'
  songs: loadSongs(),
  currentSongId: null,
  config: null,
  tracks: [],
  playback: { isPlaying: false, currentBeat: 0 },
};

function songReducer(state, action) {
  let newState;

  switch (action.type) {
    case 'GO_HOME':
      newState = {
        ...state,
        view: 'home',
        currentSongId: null,
        config: null,
        tracks: [],
        playback: { isPlaying: false, currentBeat: 0 },
      };
      break;

    case 'NEW_SONG':
      newState = {
        ...state,
        view: 'setup',
        currentSongId: null,
        config: null,
        tracks: [],
      };
      break;

    case 'OPEN_SHEET_MUSIC':
      newState = {
        ...state,
        view: 'sheet',
        currentSongId: null,
        config: null,
        tracks: [],
        playback: { isPlaying: false, currentBeat: 0 },
      };
      break;

    case 'SET_CONFIG': {
      const songId = `song-${Date.now()}`;
      const newSong = {
        id: songId,
        name: action.payload.name || 'Untitled',
        config: action.payload,
        tracks: [],
        createdAt: Date.now(),
      };
      newState = {
        ...state,
        view: 'studio',
        currentSongId: songId,
        config: action.payload,
        tracks: [],
        songs: [...state.songs, newSong],
      };
      break;
    }

    case 'OPEN_SONG': {
      const song = state.songs.find(s => s.id === action.payload);
      if (!song) return state;
      newState = {
        ...state,
        view: 'studio',
        currentSongId: song.id,
        config: song.config,
        tracks: song.tracks,
      };
      break;
    }

    case 'DELETE_SONG':
      newState = {
        ...state,
        songs: state.songs.filter(s => s.id !== action.payload),
      };
      break;

    case 'RENAME_SONG':
      newState = {
        ...state,
        songs: state.songs.map(s =>
          s.id === action.payload.id ? { ...s, name: action.payload.name } : s
        ),
      };
      break;

    case 'ADD_TRACK':
      newState = {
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
          loopMode: 'once', // 'once' | 'song' | 'choruses'
          soundType: 'synth', // 'synth' | 'beat' | 'bass' | 'keys' | 'pad'
          convertedSoundType: null, // tracks what was last converted
        }],
      };
      break;

    case 'REMOVE_TRACK':
      newState = {
        ...state,
        tracks: state.tracks.filter(t => t.id !== action.payload),
      };
      break;

    case 'UPDATE_TRACK':
      newState = {
        ...state,
        tracks: state.tracks.map(t =>
          t.id === action.payload.id
            ? { ...t, ...action.payload.updates }
            : t
        ),
      };
      break;

    case 'SET_PLAYING':
      newState = {
        ...state,
        playback: { ...state.playback, isPlaying: action.payload },
      };
      break;

    case 'SET_CURRENT_BEAT':
      // Don't save to localStorage on every beat tick
      return {
        ...state,
        playback: { ...state.playback, currentBeat: action.payload },
      };

    case 'RESET':
      return { ...initialState, songs: state.songs };

    default:
      return state;
  }

  // Auto-save current song to songs list
  if (newState.currentSongId && newState.tracks) {
    newState = {
      ...newState,
      songs: newState.songs.map(s =>
        s.id === newState.currentSongId
          ? { ...s, tracks: newState.tracks, config: newState.config }
          : s
      ),
    };
  }

  // Persist to localStorage
  saveSongs(newState.songs);

  return newState;
}

export function useSongState() {
  const [state, dispatch] = useReducer(songReducer, initialState);
  return [state, dispatch];
}
