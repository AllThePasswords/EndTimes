import { UKE_STRINGS } from '../../lib/sheet/ukulele.js';

const STRING_X = [12, 30, 48, 66];
const FRET_H = 18;
const TOP = 30;
const FRETS_SHOWN = 4;

export default function UkuleleChordDiagram({ symbol, shape }) {
  if (!shape) {
    return (
      <figure className="uke-chord">
        <figcaption className="uke-chord-name">{symbol}</figcaption>
        <p className="uke-chord-missing">No easy shape</p>
      </figure>
    );
  }
  const fretted = shape.frets.filter(f => f > 0);
  const maxFret = fretted.length ? Math.max(...fretted) : 0;
  const base = maxFret <= FRETS_SHOWN ? 1 : Math.min(...fretted);
  const y = fret => TOP + (fret - base + 0.5) * FRET_H;
  const description = shape.frets
    .map((f, i) => `${UKE_STRINGS[i].name} string ${f === 0 ? 'open' : `fret ${f}${shape.fingers[i] ? `, finger ${shape.fingers[i]}` : ''}`}`)
    .join('; ');

  return (
    <figure className="uke-chord">
      <figcaption className="uke-chord-name">{symbol}</figcaption>
      <svg width="84" height="124" viewBox="0 0 84 124" role="img" aria-label={`${symbol}: ${description}`}>
        {/* Open string markers */}
        {shape.frets.map((f, i) => (f === 0
          ? <circle key={i} cx={STRING_X[i]} cy={TOP - 9} r={4} className="uke-open" />
          : null))}
        {base === 1
          ? <rect x={STRING_X[0] - 1} y={TOP - 3} width={STRING_X[3] - STRING_X[0] + 2} height={4} className="uke-nut" />
          : <text x={STRING_X[3] + 7} y={TOP + FRET_H * 0.5 + 4} className="uke-base-fret">{base}fr</text>}
        {Array.from({ length: FRETS_SHOWN + 1 }, (_, i) => (
          <line key={i} x1={STRING_X[0]} x2={STRING_X[3]} y1={TOP + i * FRET_H} y2={TOP + i * FRET_H} className="uke-fret" />
        ))}
        {STRING_X.map((x, i) => (
          <line key={i} x1={x} x2={x} y1={TOP} y2={TOP + FRETS_SHOWN * FRET_H} className="uke-string" />
        ))}
        {shape.barre && (
          <rect
            x={STRING_X[shape.barre.from] - 7}
            y={y(shape.barre.fret) - 7}
            width={STRING_X[shape.barre.to] - STRING_X[shape.barre.from] + 14}
            height={14}
            rx={7}
            className="uke-dot"
          />
        )}
        {shape.frets.map((f, i) => (f > 0 ? (
          <g key={i}>
            <circle cx={STRING_X[i]} cy={y(f)} r={7} className="uke-dot" />
            {shape.fingers[i] > 0 && (
              <text x={STRING_X[i]} y={y(f) + 3.5} textAnchor="middle" className="uke-finger">{shape.fingers[i]}</text>
            )}
          </g>
        ) : null))}
        {UKE_STRINGS.map((s, i) => (
          <text key={s.name} x={STRING_X[i]} y={TOP + FRETS_SHOWN * FRET_H + 14} textAnchor="middle" className="uke-string-name">{s.name}</text>
        ))}
      </svg>
    </figure>
  );
}
