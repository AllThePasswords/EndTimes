import { useState } from 'react';

export default function HomePage({ songs, dispatch, signOut }) {
  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState('');

  const startRename = (song) => {
    setEditingId(song.id);
    setEditName(song.name);
  };

  const saveRename = () => {
    if (editName.trim()) {
      dispatch({ type: 'RENAME_SONG', payload: { id: editingId, name: editName.trim() } });
    }
    setEditingId(null);
  };

  const formatDate = (ts) => {
    const d = new Date(ts);
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  };

  return (
    <main className="setup" id="main">
      <div className="home-card">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <h1 className="setup-title" style={{ marginBottom: 0 }}>EndTimes</h1>
          <button className="btn btn-ghost btn-sm" onClick={signOut}>Sign out</button>
        </div>
        <p className="home-subtitle">Your songs</p>

        <div className="home-actions">
          <button
            className="btn btn-primary home-new-btn"
            onClick={() => dispatch({ type: 'NEW_SONG' })}
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="8" y1="3" x2="8" y2="13" />
              <line x1="3" y1="8" x2="13" y2="8" />
            </svg>
            New Song
          </button>
          <button
            className="btn btn-secondary home-new-btn"
            onClick={() => dispatch({ type: 'OPEN_SHEET_MUSIC' })}
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6">
              <path d="M6 12V3l8-1.5v9" />
              <circle cx="4" cy="12" r="2" />
              <circle cx="12" cy="10.5" r="2" />
            </svg>
            Sheet Music
          </button>
        </div>

        {songs.length === 0 ? (
          <div className="home-empty">
            <p>No songs yet. Create your first one.</p>
          </div>
        ) : (
          <div className="song-list">
            {songs.slice().sort((a, b) => b.createdAt - a.createdAt).map((song) => (
              <div key={song.id} className="song-item">
                <div className="song-info" onClick={() => dispatch({ type: 'OPEN_SONG', payload: song.id })}>
                  {editingId === song.id ? (
                    <input
                      className="song-rename-input input"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      onBlur={saveRename}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') saveRename();
                        if (e.key === 'Escape') setEditingId(null);
                      }}
                      onClick={(e) => e.stopPropagation()}
                      autoFocus
                    />
                  ) : (
                    <>
                      <span className="song-name">{song.name}</span>
                      <span className="song-meta">
                        {song.config?.lengthMinutes}min · {song.tracks?.length || 0} tracks · {formatDate(song.createdAt)}
                      </span>
                    </>
                  )}
                </div>
                <div className="song-actions">
                  <button
                    className="btn btn-ghost btn-sm"
                    onClick={(e) => { e.stopPropagation(); startRename(song); }}
                    aria-label="Rename song"
                    title="Rename"
                  >
                    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.5">
                      <path d="M10 2l2 2L5 11H3V9l7-7z" />
                    </svg>
                  </button>
                  <button
                    className="btn btn-ghost btn-sm"
                    onClick={(e) => { e.stopPropagation(); dispatch({ type: 'DELETE_SONG', payload: song.id }); }}
                    aria-label="Delete song"
                    title="Delete"
                  >
                    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.5">
                      <path d="M2 4h10" />
                      <path d="M5 4V3a1 1 0 011-1h2a1 1 0 011 1v1" />
                      <path d="M3 4l.7 8a1 1 0 001 .9h4.6a1 1 0 001-.9L11 4" />
                    </svg>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
