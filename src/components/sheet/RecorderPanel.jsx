import RecorderDiagram from './RecorderDiagram.jsx';
import { barStarts, scoreEnd } from '../../lib/sheet/score.js';
import { noteName } from '../../lib/sheet/theory.js';
import { describeFingering, recorderFingering } from '../../lib/sheet/recorder.js';

export default function RecorderPanel({ score, part, stripOnly = false }) {
  const fifths = score.key.fifths;

  if (stripOnly) {
    const end = scoreEnd(score);
    const bars = barStarts(score, end);
    return (
      <section className="sheet-card">
        <h2 className="sheet-section-title">Note-by-note fingering</h2>
        <p className="sheet-muted">Follow along bar by bar. Filled holes are covered; half-filled holes are half covered.</p>
        <ol className="rec-strip">
          {bars.map((start, i) => {
            const barEnd = bars[i + 1] ?? end;
            const notes = part.notes.filter(n => n.start >= start - 1e-6 && n.start < barEnd - 1e-6);
            const held = part.notes.some(n => n.start < start && n.start + n.dur > start + 1e-6);
            const label = score.pickup > 0 ? (i === 0 ? 'Pickup' : i) : i + 1;
            return (
              <li key={start} className="rec-strip-bar">
                <span className="rec-strip-num">{label}</span>
                <div className="rec-strip-notes">
                  {notes.length ? notes.map((n, j) => (
                    <RecorderDiagram key={j} size="sm" holes={recorderFingering(n.midi)} name={noteName(n.midi, fifths, { octave: false })} />
                  )) : <span className="sheet-muted rec-strip-rest">{held ? 'keep holding' : 'rest'}</span>}
                </div>
              </li>
            );
          })}
        </ol>
      </section>
    );
  }

  return (
    <section className="sheet-card">
      <h2 className="sheet-section-title">Notes you’ll need</h2>
      <p className="sheet-muted">
        Learn these fingerings first, easiest notes highlighted. T is the thumb hole on the back.
        High-note fingerings can vary a little between recorder makers.
      </p>
      <div className="sheet-diagram-grid">
        {part.notesUsed.map(n => (
          <figure key={n.midi} className={`rec-note${n.difficulty <= 1.2 ? ' easy' : ''}`}>
            <RecorderDiagram holes={n.holes} name={n.name} />
            <figcaption className="visually-hidden">{n.name}: {n.holes ? describeFingering(n.holes) : 'not playable'}</figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}
