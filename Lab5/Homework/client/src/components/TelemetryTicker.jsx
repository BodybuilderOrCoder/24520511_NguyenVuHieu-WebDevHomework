/**
 * Ex 1.1 — replaces the dead `react-ticker` package with a CSS @keyframes marquee (translate3d → GPU).
 * The text is duplicated so the -50% loop is seamless; the copy is hidden from assistive tech.
 */
export function TelemetryTicker({ items }) {
  const line = items.join('  •  ');
  return (
    <p className="ticker">
      <span className="visually-hidden">{line}</span>
      <span className="ticker-track" aria-hidden="true">
        <span>{line}  •  </span>
        <span>{line}  •  </span>
      </span>
    </p>
  );
}
