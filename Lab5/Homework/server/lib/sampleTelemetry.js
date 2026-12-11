// Deterministic synthetic telemetry (classroom sample data, not real match data).

/** Small seeded PRNG so every seed run produces identical samples. */
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const r1 = (v) => Math.round(v * 10) / 10;

export const SAMPLE_INTERVAL_MS = 250;
export const SAMPLE_COUNT = 60; // 15 s clip

/** @param {{ fps: number, verticalRecoilDeg: number, syncOffsetMs: number }} reel @param {number} seed */
export function generateSamples(reel, seed) {
  const rand = mulberry32(seed);
  return Array.from({ length: SAMPLE_COUNT }, (_, i) => ({
    tMs: i * SAMPLE_INTERVAL_MS,
    fps: r1(Math.min(60, reel.fps + 0.2 - rand() * 0.4)),
    recoilDeg: r1(reel.verticalRecoilDeg + (rand() - 0.5) * 0.8),
    desyncMs: reel.syncOffsetMs > 0 ? r1(reel.syncOffsetMs + rand() * 3) : r1(rand()),
  }));
}
