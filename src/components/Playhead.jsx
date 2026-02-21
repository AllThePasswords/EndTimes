export default function Playhead({ currentBeat, pxPerBeat, sidebarWidth }) {
  return (
    <div
      className="playhead"
      style={{ left: currentBeat * pxPerBeat + sidebarWidth }}
      aria-hidden="true"
    >
      <div className="playhead-cap" />
    </div>
  );
}
