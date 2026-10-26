// Front view of a soprano recorder. The thumb hole (on the back) is drawn to the left.
// holes: [thumb, L1, L2, L3, R1, R2, R3, R4] — 1 closed, 0 open, 0.5 half

const FRONT_Y = [18, 32, 46, 66, 80, 94, 108];

function Hole({ cx, cy, r, state, side = 'left' }) {
  if (state === 0.5) {
    const sweep = side === 'left' ? 0 : 1;
    return (
      <g>
        <circle cx={cx} cy={cy} r={r} className="rec-hole-open" />
        <path
          d={`M ${cx} ${cy - r} A ${r} ${r} 0 0 ${sweep} ${cx} ${cy + r} Z`}
          className="rec-hole-closed"
        />
      </g>
    );
  }
  return <circle cx={cx} cy={cy} r={r} className={state ? 'rec-hole-closed' : 'rec-hole-open'} />;
}

export default function RecorderDiagram({ holes, name, size = 'md' }) {
  const scale = size === 'sm' ? 0.62 : 1;
  const width = 52 * scale;
  const height = (name ? 140 : 124) * scale;
  if (!holes) {
    return <div className="rec-diagram rec-diagram-missing">{name}<br />—</div>;
  }
  const label = holes
    .map((h, i) => `${i === 0 ? 'thumb' : i <= 3 ? `L${i}` : `R${i - 3}`} ${h === 1 ? 'closed' : h ? 'half' : 'open'}`)
    .join(', ');

  return (
    <svg
      className={`rec-diagram rec-diagram-${size}`}
      width={width}
      height={height}
      viewBox={`0 0 52 ${name ? 140 : 124}`}
      role="img"
      aria-label={`${name ? `${name}: ` : ''}${label}`}
    >
      <rect x="22" y="4" width="22" height="116" rx="8" className="rec-body" />
      <line x1="24" y1="56" x2="42" y2="56" className="rec-divider" />
      {/* Thumb (back) hole */}
      <Hole cx={9} cy={18} r={5.5} state={holes[0]} />
      <text x="9" y="31" className="rec-thumb-label" textAnchor="middle">T</text>
      {/* Front holes */}
      {FRONT_Y.slice(0, 5).map((y, i) => (
        <Hole key={i} cx={33} cy={y} r={5} state={holes[i + 1]} />
      ))}
      {/* Double holes R3 and R4: half = only the small hole covered */}
      {[6, 7].map(i => {
        const y = FRONT_Y[i - 1];
        const state = holes[i];
        return (
          <g key={i}>
            <circle cx={29.5} cy={y} r={3.4} className={state === 1 ? 'rec-hole-closed' : 'rec-hole-open'} />
            <circle cx={37} cy={y} r={2.4} className={state ? 'rec-hole-closed' : 'rec-hole-open'} />
          </g>
        );
      })}
      {name && <text x="33" y="136" textAnchor="middle" className="rec-name">{name}</text>}
    </svg>
  );
}
