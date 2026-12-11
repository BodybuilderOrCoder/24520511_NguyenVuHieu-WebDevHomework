import { FPS_NOMINAL, fpsBadge } from '@lab5hw/shared/telemetry';

const round = (value, digits = 2) => Math.round(value * 10 ** digits) / 10 ** digits;

/**
 * Pure summary of one clip's sub-second telemetry (used by the API, the agent tool and appeal snapshots).
 * @param {{ fps: number, recoilDeg: number, desyncMs: number }[]} samples
 */
export function summarizeTelemetry(samples) {
  if (!samples?.length) return null;
  const n = samples.length;
  const fps = samples.map((s) => s.fps);
  const fpsMean = fps.reduce((a, b) => a + b, 0) / n;
  const variance = fps.reduce((acc, f) => acc + (f - fpsMean) ** 2, 0) / n;
  const frameDeltas = fps.map((f) => 1000 / f).sort((a, b) => a - b);
  const p95 = frameDeltas[Math.min(n - 1, Math.ceil(0.95 * n) - 1)];
  const recoil = samples.map((s) => s.recoilDeg);

  return {
    sampleCount: n,
    fpsMean: round(fpsMean),
    fpsMin: Math.min(...fps),
    fpsStdDev: round(Math.sqrt(variance)),
    stabilityPct: round((fps.filter((f) => f >= FPS_NOMINAL).length / n) * 100, 1),
    recoilMeanDeg: round(recoil.reduce((a, b) => a + b, 0) / n),
    recoilMaxDeg: Math.max(...recoil),
    desyncMaxMs: Math.max(...samples.map((s) => s.desyncMs)),
    frameDeltaP95Ms: round(p95),
    badge: fpsBadge(round(fpsMean)),
  };
}
