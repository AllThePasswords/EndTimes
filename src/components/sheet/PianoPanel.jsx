import PianoKeys from './PianoKeys.jsx';
import { noteName } from '../../lib/sheet/theory.js';

export default function PianoPanel({ score, part }) {
  const melodyNotes = [...new Set(part.notes.map(n => n.midi))].sort((a, b) => a - b);
  const fifths = score.key.fifths;

  return (
    <>
      <section className="sheet-card">
        <h2 className="sheet-section-title">Right hand: the melody</h2>
        <p className="sheet-muted">
          These are the keys the tune uses ({melodyNotes.map(m => noteName(m, fifths)).join(', ')}). The dot marks middle C.
        </p>
        <PianoKeys
          highlight={melodyNotes}
          low={60}
          markMiddleC
          maxWidth={420}
          label={`Melody keys: ${melodyNotes.map(m => noteName(m, fifths)).join(', ')}`}
        />
      </section>

      {part.leftHandStyle !== 'none' && part.chordsUsed.length > 0 && (
        <section className="sheet-card">
          <h2 className="sheet-section-title">
            Left hand: {part.leftHandStyle === 'bass' ? 'bass notes' : 'chords'}
          </h2>
          <p className="sheet-muted">
            Play these {part.leftHandStyle === 'bass' ? 'notes' : 'chords'} below middle C when their name appears over the music.
          </p>
          <div className="sheet-diagram-grid">
            {part.chordsUsed.map(c => (
              <figure key={`${c.root}:${c.quality}`} className="piano-chord">
                <figcaption className="piano-chord-name">{c.symbol}</figcaption>
                <PianoKeys highlight={c.voicing} label={`${c.symbol}: ${c.noteNames.join(', ')}`} />
                <span className="sheet-muted piano-chord-notes">{c.noteNames.join(' – ')}</span>
              </figure>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
