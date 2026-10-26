import { barStarts, scoreEnd } from '../../lib/sheet/score.js';
import { chordSymbol } from '../../lib/sheet/theory.js';

// Tab lines from top to bottom: A, E, C, G (string indexes 3..0)
const LINE_ORDER = [3, 2, 1, 0];
const LINE_NAMES = ['A', 'E', 'C', 'G'];
const LINE_GAP = 14;
const LEFT = 26;
const WIDTH = 760;
const CHORD_ROW = 16;

export default function UkuleleTab({ score, tab, measuresPerLine = 4 }) {
  const end = scoreEnd(score);
  const bars = barStarts(score, end);
  const firstLine = measuresPerLine + (score.pickup > 0 ? 1 : 0);
  const lineStarts = [0];
  for (let i = firstLine; i < bars.length; i += measuresPerLine) lineStarts.push(i);
  const lines = lineStarts.map((s, li) => {
    const e = lineStarts[li + 1] ?? bars.length;
    return bars.slice(s, e).map((start, j) => ({ start, end: bars[s + j + 1] ?? end }));
  });
  const fullBar = score.timeSig[0] * (4 / score.timeSig[1]);

  return (
    <div className="uke-tab">
      {lines.map((measures, li) => {
        // Measures get width by length so a short pickup bar stays narrow
        const totalLen = measures.reduce((s, m) => s + (m.end - m.start), 0);
        const lineLen = Math.max(totalLen, fullBar * Math.min(measures.length, measuresPerLine));
        const pxPerQ = (WIDTH - LEFT - 4) / lineLen;
        const lineStart = measures[0].start;
        const lineEnd = measures[measures.length - 1].end;
        const x = t => LEFT + (t - lineStart) * pxPerQ + 10;
        const height = CHORD_ROW + LINE_GAP * 3 + 22;
        const notes = tab.filter(n => n.start >= lineStart - 1e-6 && n.start < lineEnd - 1e-6);
        const chords = score.chords.filter(c => c.start >= lineStart - 1e-6 && c.start < lineEnd - 1e-6);
        const lastX = LEFT + (lineEnd - lineStart) * pxPerQ;
        return (
          <svg
            key={li}
            viewBox={`0 0 ${WIDTH} ${height}`}
            className="uke-tab-line"
            role="img"
            aria-label={`Ukulele tab, bars ${bars.indexOf(lineStart) + 1} to ${bars.indexOf(lineStart) + measures.length}: ${notes.map(n => `${LINE_NAMES[LINE_ORDER.indexOf(n.string)]} string fret ${n.fret}`).join(', ')}`}
          >
            {chords.map((c, i) => (
              <text key={i} x={x(c.start) - 4} y={11} className="uke-tab-chord">{chordSymbol(c, score.key.fifths, true)}</text>
            ))}
            {LINE_NAMES.map((name, i) => (
              <g key={name}>
                <text x={4} y={CHORD_ROW + 8 + i * LINE_GAP + 4} className="uke-tab-string">{name}</text>
                <line x1={LEFT} x2={lastX} y1={CHORD_ROW + 8 + i * LINE_GAP} y2={CHORD_ROW + 8 + i * LINE_GAP} className="uke-tab-rule" />
              </g>
            ))}
            {[...measures.map(m => m.start), lineEnd].map((t, i) => (
              <line
                key={i}
                x1={LEFT + (t - lineStart) * pxPerQ}
                x2={LEFT + (t - lineStart) * pxPerQ}
                y1={CHORD_ROW + 8}
                y2={CHORD_ROW + 8 + LINE_GAP * 3}
                className={i === measures.length && li === lines.length - 1 ? 'uke-tab-bar uke-tab-final' : 'uke-tab-bar'}
              />
            ))}
            {notes.map((n, i) => {
              const row = LINE_ORDER.indexOf(n.string);
              const cy = CHORD_ROW + 8 + row * LINE_GAP;
              const label = String(n.fret);
              const w = label.length * 7 + 4;
              return (
                <g key={i}>
                  <rect x={x(n.start) - w / 2} y={cy - 6} width={w} height={12} className="uke-tab-erase" />
                  <text x={x(n.start)} y={cy + 4} textAnchor="middle" className="uke-tab-fret">{label}</text>
                </g>
              );
            })}
          </svg>
        );
      })}
    </div>
  );
}
