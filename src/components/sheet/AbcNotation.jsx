import { useEffect, useRef } from 'react';
import abcjs from 'abcjs';

// Renders ABC notation to SVG and hands the parsed tune back for playback
export default function AbcNotation({ abc, onRender, label }) {
  const ref = useRef(null);

  useEffect(() => {
    if (!ref.current) return;
    const [tune] = abcjs.renderAbc(ref.current, abc, {
      responsive: 'resize',
      add_classes: true,
      paddingtop: 8,
      paddingbottom: 8,
      paddingleft: 8,
      paddingright: 8,
      staffwidth: 760,
      foregroundColor: 'currentColor',
      format: {
        titlefont: 'Fraunces 22',
        subtitlefont: 'IBM Plex Sans 13',
        composerfont: 'IBM Plex Sans 12',
        gchordfont: 'IBM Plex Sans 13 bold',
        vocalfont: 'IBM Plex Sans 10',
        annotationfont: 'IBM Plex Sans 11',
      },
    });
    onRender?.(tune);
  }, [abc, onRender]);

  return <div className="abc-notation" ref={ref} role="img" aria-label={label} />;
}
