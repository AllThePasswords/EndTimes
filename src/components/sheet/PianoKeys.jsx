import { isBlackKey } from '../../lib/sheet/theory.js';

const WHITE_W = 14;
const WHITE_H = 54;
const BLACK_W = 9;
const BLACK_H = 34;

// A small keyboard with some keys highlighted. Shows whole octaves from C.
export default function PianoKeys({ highlight = [], label, low, high, markMiddleC = false, maxWidth = 260 }) {
  const lowest = Math.min(...highlight, low ?? Infinity);
  const highest = Math.max(...highlight, high ?? -Infinity);
  const start = Math.floor(lowest / 12) * 12;
  const end = Math.max(start + 23, Math.ceil((highest + 1) / 12) * 12 - 1);
  const lit = new Set(highlight);

  const whites = [];
  const blacks = [];
  let wi = 0;
  for (let m = start; m <= end; m++) {
    if (isBlackKey(m)) {
      blacks.push({ m, x: wi * WHITE_W - BLACK_W / 2 });
    } else {
      whites.push({ m, x: wi * WHITE_W });
      wi++;
    }
  }
  const width = wi * WHITE_W + 1;

  return (
    <svg
      className="piano-keys"
      viewBox={`0 0 ${width} ${WHITE_H + 2}`}
      width={Math.min(width * 1.4, maxWidth)}
      role="img"
      aria-label={label}
    >
      {whites.map(k => (
        <g key={k.m}>
          <rect x={k.x + 0.5} y={0.5} width={WHITE_W - 1} height={WHITE_H} rx={2} className={lit.has(k.m) ? 'key-white key-lit' : 'key-white'} />
          {markMiddleC && k.m === 60 && <circle cx={k.x + WHITE_W / 2} cy={WHITE_H - 7} r={2} className="key-middle-c" />}
        </g>
      ))}
      {blacks.map(k => (
        <rect key={k.m} x={k.x} y={0.5} width={BLACK_W} height={BLACK_H} rx={1.5} className={lit.has(k.m) ? 'key-black key-lit' : 'key-black'} />
      ))}
    </svg>
  );
}
