import UkuleleChordDiagram from './UkuleleChordDiagram.jsx';
import UkuleleTab from './UkuleleTab.jsx';

export default function UkulelePanel({ score, part, tabOnly = false }) {
  if (tabOnly) {
    return (
      <section className="sheet-card">
        <h2 className="sheet-section-title">Melody tab</h2>
        <p className="sheet-muted">Pick the melody one note at a time. Lines are strings (A on top); numbers are frets.</p>
        <UkuleleTab score={score} tab={part.tab} />
      </section>
    );
  }

  return (
    <>
      {part.chordsUsed.length > 0 && (
        <section className="sheet-card">
          <h2 className="sheet-section-title">Chords</h2>
          <p className="sheet-muted">Strings left to right are G, C, E, A. Numbers show which finger to use; a bar means one finger presses several strings.</p>
          <div className="sheet-diagram-grid">
            {part.chordsUsed.map(c => (
              <UkuleleChordDiagram key={`${c.root}:${c.quality}`} symbol={c.symbol} shape={c.shape} />
            ))}
          </div>
        </section>
      )}
      <section className="sheet-card">
        <h2 className="sheet-section-title">Strumming</h2>
        <div className="uke-strum">
          <div>
            <span className="sheet-toolbar-label">Start with</span>
            <code className="uke-strum-pattern">{part.strum.easy}</code>
          </div>
          <div>
            <span className="sheet-toolbar-label">Then try</span>
            <code className="uke-strum-pattern">{part.strum.next}</code>
          </div>
          <div>
            <span className="sheet-toolbar-label">Count</span>
            <code className="uke-strum-pattern">{part.strum.counts}</code>
          </div>
        </div>
        <p className="sheet-muted">D = strum down, U = strum up, – = let it ring.</p>
      </section>
    </>
  );
}
