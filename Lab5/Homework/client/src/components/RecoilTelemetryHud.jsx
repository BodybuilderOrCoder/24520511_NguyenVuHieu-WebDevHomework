import { calcZoneDelta, fpsBadge, ZONES } from '@lab5hw/shared/telemetry';
import { useMemo } from 'react';

const signed = (n) => (n > 0 ? `+${n.toFixed(1)}` : n < 0 ? `−${Math.abs(n).toFixed(1)}` : '±0.0');

/**
 * HW1 (Slide 30) — pure HUD overlay. Badge thresholds and the regional baseline come from the shared
 * package, so the API summary, the agent tools and this overlay always agree.
 * @param {{ telemetry: { fps: number, verticalRecoilDeg: number, syncOffsetMs: number }, zone: string }} props
 */
export function RecoilTelemetryHud({ telemetry, zone }) {
  const { fps, verticalRecoilDeg, syncOffsetMs } = telemetry;
  // Regional telemetry comparison across tournament servers.
  const regionalVariance = useMemo(() => calcZoneDelta(verticalRecoilDeg, zone), [verticalRecoilDeg, zone]);
  const badgeState = fpsBadge(fps);

  return (
    <section className="reel-hud hud-overlay-canvas" aria-label="Recoil telemetry">
      <span className={`hud-badge hud-${badgeState.toLowerCase()}`}>{badgeState}</span>
      <span>{fps} fps</span>
      <span>recoil {verticalRecoilDeg}°</span>
      <span>sync {syncOffsetMs} ms</span>
      {regionalVariance !== null && (
        <span className="hud-variance">
          {signed(regionalVariance)}° vs {zone} baseline {ZONES[zone].baselineRecoilDeg.toFixed(1)}°
        </span>
      )}
    </section>
  );
}
