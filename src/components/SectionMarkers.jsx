export default function SectionMarkers({ sections, pxPerBeat }) {
  return (
    <div className="section-markers" role="list" aria-label="Song sections">
      {sections.map((section, i) => {
        const width = (section.endBeat - section.startBeat) * pxPerBeat;
        return (
          <div
            key={i}
            className={`section-marker${section.type === 'chorus' ? ' chorus' : ''}`}
            style={{ width }}
            role="listitem"
          >
            {section.label}
          </div>
        );
      })}
    </div>
  );
}
